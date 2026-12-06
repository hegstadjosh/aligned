import "server-only";
import { createHash } from "node:crypto";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { sql } from "drizzle-orm";
import { getDb, schema } from "@/server/db";

export const FREE_TIER_MAX_PACKS = 3;
export const FREE_TIER_MAX_TUTOR_TURNS = 30;
export const GUEST_DAILY_MAX_PACKS = 2;
export const GUEST_DAILY_MAX_TURNS = 12;
export const IP_HOURLY_PACK_LIMIT = 18;
export const IP_HOURLY_TURN_LIMIT = 120;
export const IP_HOURLY_BYOK_LIMIT = 60;

// Pricing in microdollars per 1M tokens (1,000,000 microdollars = $1.00)
const MODEL_PRICING_MICRO_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash": { input: 200_000, output: 800_000 },
  "gemini-3.5-flash-lite": { input: 150_000, output: 600_000 },
  "gemini-embedding-001": { input: 25_000, output: 0 },
};

export type ByokProvider = "google" | "openai" | "anthropic";

export interface ByokCredentials {
  provider: ByokProvider;
  apiKey: string;
}

export class SpendGuardError extends Error {
  readonly code: "QUOTA_EXCEEDED" | "RATE_LIMITED" | "GLOBAL_CAP_REACHED" | "AUTH_REQUIRED";
  readonly status: number;

  constructor(
    code: "QUOTA_EXCEEDED" | "RATE_LIMITED" | "GLOBAL_CAP_REACHED" | "AUTH_REQUIRED",
    message: string,
    status = 429,
  ) {
    super(message);
    this.name = "SpendGuardError";
    this.code = code;
    this.status = status;
  }
}

export function extractByokFromRequest(req: Request): ByokCredentials | null {
  const provider = req.headers.get("x-aligned-byok-provider")?.trim().toLowerCase();
  const apiKey = req.headers.get("x-aligned-byok-key")?.trim();
  if (!apiKey || apiKey.length < 16) return null;
  if (provider === "google" || provider === "openai" || provider === "anthropic") {
    return { provider, apiKey };
  }
  return null;
}

export function hashClientIp(req: Request): string {
  // Prefer Vercel's platform-verified header; fall back to rightmost hop of X-Forwarded-For
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const fwdParts = req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  const ip = vercelIp || fwdParts?.[fwdParts.length - 1] || req.headers.get("x-real-ip")?.trim() || "local";
  return createHash("sha256").update(`aligned-ip-v1:${ip}`).digest("hex").slice(0, 24);
}

export function estimateCostMicrodollars(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = MODEL_PRICING_MICRO_PER_1M[model] ?? { input: 300_000, output: 1_200_000 };
  const inputCost = (Math.max(0, inputTokens) / 1_000_000) * pricing.input;
  const outputCost = (Math.max(0, outputTokens) / 1_000_000) * pricing.output;
  return Math.max(1, Math.ceil(inputCost + outputCost));
}

export function getChatModel(byok: ByokCredentials | null): {
  model: LanguageModel;
  modelName: string;
} {
  if (byok) {
    if (byok.provider === "anthropic") {
      const anthropic = createAnthropic({ apiKey: byok.apiKey });
      return { model: anthropic("claude-sonnet-4-5-20250929"), modelName: "byok:claude-sonnet" };
    }
    if (byok.provider === "openai") {
      const openai = createOpenAI({ apiKey: byok.apiKey });
      return { model: openai("gpt-4.1-mini"), modelName: "byok:gpt-4.1-mini" };
    }
    const google = createGoogleGenerativeAI({ apiKey: byok.apiKey });
    return { model: google("gemini-3.5-flash-lite"), modelName: "byok:gemini-3.5-flash-lite" };
  }

  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!key) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured");
  const google = createGoogleGenerativeAI({ apiKey: key });
  return { model: google("gemini-3.5-flash-lite"), modelName: "gemini-3.5-flash-lite" };
}

export function getFallbackChatModel(): { model: LanguageModel; modelName: string } | null {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!key) return null;
  const google = createGoogleGenerativeAI({ apiKey: key });
  return { model: google("gemini-3.5-flash"), modelName: "gemini-3.5-flash" };
}

export function googleThinkingOptions(
  byok: ByokCredentials | null,
  level: "low" | "minimal" = "low",
) {
  if (byok && byok.provider !== "google") return undefined;
  return {
    google: {
      thinkingConfig: {
        thinkingLevel: level,
      },
    },
  };
}

/**
 * Strictly isolates BYOK requests from the server's Google API key:
 * when a BYOK header is supplied with OpenAI/Anthropic, returns null so callers
 * rely on Postgres BM25 full-text search instead of burning server Google embeddings.
 */
export function getEmbeddingModel(byok: ByokCredentials | null) {
  if (byok) {
    if (byok.provider !== "google") return null;
    const google = createGoogleGenerativeAI({ apiKey: byok.apiKey });
    return google.textEmbeddingModel("gemini-embedding-001");
  }
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;
  const google = createGoogleGenerativeAI({ apiKey });
  return google.textEmbeddingModel("gemini-embedding-001");
}

export interface SpendReservation {
  bucket: "public" | "dev_seed" | "byok";
  reservedMicrodollars: number;
  userId: string | null;
  ipHash: string;
  operation: string;
  modelName: string;
  quotaIncremented: "pack" | "turn" | null;
  settled: boolean;
}

export async function enforceAndReserveSpend(params: {
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  kind: "pack" | "turn" | "vision" | "embed";
  operation: string;
  estimatedMicrodollars: number;
  byok: ByokCredentials | null;
  bucket?: "public" | "dev_seed";
}): Promise<SpendReservation> {
  const db = getDb();

  if (params.byok) {
    // Still enforce an IP hourly abuse cap even on BYOK requests
    const byokRows = await db.execute<{ cnt: number }>(sql`
      SELECT count(*)::int AS cnt
      FROM aligned_v2.usage_ledger
      WHERE ip_hash = ${params.ipHash}
        AND bucket = 'byok'
        AND created_at > now() - interval '1 hour'
    `);
    if (Number(byokRows[0]?.cnt ?? 0) >= IP_HOURLY_BYOK_LIMIT) {
      throw new SpendGuardError(
        "RATE_LIMITED",
        "Hourly request limit reached on this network. Please try again shortly.",
        429,
      );
    }
    return {
      bucket: "byok",
      reservedMicrodollars: 0,
      userId: params.userId,
      ipHash: params.ipHash,
      operation: params.operation,
      modelName: `byok:${params.byok.provider}`,
      quotaIncremented: null,
      settled: false,
    };
  }

  const bucket = params.bucket ?? "public";

  if (bucket === "public") {
    // Shared-NAT safe hourly burst check per hashed IP across public operations
    const hourlyLimit = params.kind === "pack" ? IP_HOURLY_PACK_LIMIT : IP_HOURLY_TURN_LIMIT;
    const recentRows = await db.execute<{ cnt: number }>(sql`
      SELECT count(*)::int AS cnt
      FROM aligned_v2.usage_ledger
      WHERE ip_hash = ${params.ipHash}
        AND bucket = 'public'
        AND created_at > now() - interval '1 hour'
    `);
    const cnt = Number(recentRows[0]?.cnt ?? 0);
    if (cnt >= hourlyLimit) {
      throw new SpendGuardError(
        "RATE_LIMITED",
        "Hourly network burst limit reached on this connection. Try again shortly or add your own browser API key.",
        429,
      );
    }

    // Signed-out guest instant trial: 2 study kits + 12 interactive AI turns per IP per 24h
    let quotaIncremented: "pack" | "turn" | null = null;
    if (!params.userId) {
      if (params.kind === "pack") {
        const guestPacks = await db.execute<{ cnt: number }>(sql`
          SELECT count(*)::int AS cnt
          FROM aligned_v2.usage_ledger
          WHERE ip_hash = ${params.ipHash}
            AND user_id IS NULL
            AND bucket = 'public'
            AND operation = 'generate_pack'
            AND created_at > now() - interval '24 hours'
        `);
        if (Number(guestPacks[0]?.cnt ?? 0) >= GUEST_DAILY_MAX_PACKS) {
          throw new SpendGuardError(
            "AUTH_REQUIRED",
            "You have used your 2 instant guest study kits. Sign in free for 3 more saved kits and course folders, or add your own API key in Settings.",
            401,
          );
        }
      } else if (params.kind === "turn" || params.kind === "vision") {
        const guestTurns = await db.execute<{ cnt: number }>(sql`
          SELECT count(*)::int AS cnt
          FROM aligned_v2.usage_ledger
          WHERE ip_hash = ${params.ipHash}
            AND user_id IS NULL
            AND bucket = 'public'
            AND operation <> 'generate_pack'
            AND created_at > now() - interval '24 hours'
        `);
        if (Number(guestTurns[0]?.cnt ?? 0) >= GUEST_DAILY_MAX_TURNS) {
          throw new SpendGuardError(
            "AUTH_REQUIRED",
            "You have used your 12 instant guest AI turns. Sign in free for 30 more turns and saved progress, or add your own API key in Settings.",
            401,
          );
        }
      }
    } else if (params.kind === "pack") {
      // Atomic quota check-and-increment in Postgres (eliminates TOCTOU race condition)
      const claimed = await db.execute<{ id: string }>(sql`
        UPDATE aligned_v2.users
        SET packs_generated = packs_generated + 1
        WHERE id = ${params.userId}::uuid
          AND (tier = 'vip' OR packs_generated < ${FREE_TIER_MAX_PACKS})
        RETURNING id
      `);
      if (claimed.length === 0) {
        throw new SpendGuardError(
          "QUOTA_EXCEEDED",
          `You have used all ${FREE_TIER_MAX_PACKS} free Study Kit generations. Paste your own Gemini, OpenAI, or Anthropic key in Settings for unlimited kits.`,
          429,
        );
      }
      quotaIncremented = "pack";
    } else if (params.kind === "turn" || params.kind === "vision") {
      const claimed = await db.execute<{ id: string }>(sql`
        UPDATE aligned_v2.users
        SET tutor_turns_used = tutor_turns_used + 1
        WHERE id = ${params.userId}::uuid
          AND (tier = 'vip' OR tutor_turns_used < ${FREE_TIER_MAX_TUTOR_TURNS})
        RETURNING id
      `);
      if (claimed.length === 0) {
        throw new SpendGuardError(
          "QUOTA_EXCEEDED",
          `You have used all ${FREE_TIER_MAX_TUTOR_TURNS} free tutor, grading, and Teach-It-Back turns. Add a browser-only API key in Settings for unlimited turns.`,
          429,
        );
      }
      quotaIncremented = "turn";
    }

    const est = Math.max(100, Math.ceil(params.estimatedMicrodollars));
    const reserved = await db.execute<{ id: number }>(sql`
      UPDATE aligned_v2.global_spend_guard
      SET reserved_microdollars = reserved_microdollars + ${est},
          updated_at = now()
      WHERE id = 1
        AND spent_microdollars + reserved_microdollars + ${est} <= cap_microdollars
      RETURNING id
    `);

    if (reserved.length === 0) {
      // Refund user counter since global cap blocked execution
      if (params.userId && quotaIncremented === "pack") {
        await db.execute(sql`
          UPDATE aligned_v2.users
          SET packs_generated = GREATEST(0, packs_generated - 1)
          WHERE id = ${params.userId}::uuid
        `);
      } else if (params.userId && quotaIncremented === "turn") {
        await db.execute(sql`
          UPDATE aligned_v2.users
          SET tutor_turns_used = GREATEST(0, tutor_turns_used - 1)
          WHERE id = ${params.userId}::uuid
        `);
      }
      throw new SpendGuardError(
        "GLOBAL_CAP_REACHED",
        "AlignEd's public free AI pool has reached its hard safety cap. All example kits remain free, and you can paste your own Gemini, OpenAI, or Anthropic key in Settings for unlimited generation.",
        503,
      );
    }

    return {
      bucket: "public",
      reservedMicrodollars: est,
      userId: params.userId,
      ipHash: params.ipHash,
      operation: params.operation,
      modelName: "gemini-3.5-flash-lite",
      quotaIncremented,
      settled: false,
    };
  }

  // dev_seed bucket
  const est = Math.max(100, Math.ceil(params.estimatedMicrodollars));
  const reserved = await db.execute<{ id: number }>(sql`
    UPDATE aligned_v2.global_spend_guard
    SET dev_spent_microdollars = dev_spent_microdollars + ${est},
        updated_at = now()
    WHERE id = 1
      AND dev_spent_microdollars + ${est} <= dev_cap_microdollars
    RETURNING id
  `);
  if (reserved.length === 0) {
    throw new SpendGuardError("GLOBAL_CAP_REACHED", "Dev/seed hard API cap reached ($3.00).", 503);
  }
  return {
    bucket: "dev_seed",
    reservedMicrodollars: est,
    userId: params.userId,
    ipHash: params.ipHash,
    operation: params.operation,
    modelName: "gemini-3.5-flash-lite",
    quotaIncremented: null,
    settled: false,
  };
}

export async function settleSpend(
  reservation: SpendReservation,
  usage: {
    inputTokens: number;
    outputTokens: number;
    modelName?: string;
    succeeded: boolean;
  },
): Promise<number> {
  // Strictly idempotent per reservation object
  if (reservation.settled) return 0;
  reservation.settled = true;

  const db = getDb();
  const modelName = usage.modelName ?? reservation.modelName;

  if (reservation.bucket === "byok") {
    await db.insert(schema.usageLedger).values({
      userId: reservation.userId,
      ipHash: reservation.ipHash,
      bucket: "byok",
      operation: reservation.operation,
      model: modelName,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costMicrodollars: 0,
    });
    return 0;
  }

  // Refund atomic user counter if operation failed before producing a result
  if (!usage.succeeded && reservation.userId && reservation.quotaIncremented) {
    if (reservation.quotaIncremented === "pack") {
      await db.execute(sql`
        UPDATE aligned_v2.users
        SET packs_generated = GREATEST(0, packs_generated - 1)
        WHERE id = ${reservation.userId}::uuid
      `);
    } else if (reservation.quotaIncremented === "turn") {
      await db.execute(sql`
        UPDATE aligned_v2.users
        SET tutor_turns_used = GREATEST(0, tutor_turns_used - 1)
        WHERE id = ${reservation.userId}::uuid
      `);
    }
  }

  const actual = usage.succeeded
    ? estimateCostMicrodollars(modelName, usage.inputTokens, usage.outputTokens)
    : 0;

  if (reservation.bucket === "public") {
    await db.execute(sql`
      UPDATE aligned_v2.global_spend_guard
      SET reserved_microdollars = GREATEST(0, reserved_microdollars - ${reservation.reservedMicrodollars}),
          spent_microdollars = spent_microdollars + ${actual},
          updated_at = now()
      WHERE id = 1
    `);
  } else {
    const delta = actual - reservation.reservedMicrodollars;
    await db.execute(sql`
      UPDATE aligned_v2.global_spend_guard
      SET dev_spent_microdollars = GREATEST(0, dev_spent_microdollars + ${delta}),
          updated_at = now()
      WHERE id = 1
    `);
  }

  await db.insert(schema.usageLedger).values({
    userId: reservation.userId,
    ipHash: reservation.ipHash,
    bucket: reservation.bucket,
    operation: reservation.operation,
    model: modelName,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    costMicrodollars: actual,
  });

  return actual;
}

export async function getGlobalSpendSnapshot() {
  const db = getDb();
  const rows = await db.execute<{
    cap_microdollars: number;
    spent_microdollars: number;
    reserved_microdollars: number;
    dev_cap_microdollars: number;
    dev_spent_microdollars: number;
  }>(sql`SELECT * FROM aligned_v2.global_spend_guard WHERE id = 1`);
  const r = rows[0];
  return {
    publicCapUsd: (r?.cap_microdollars ?? 15_000_000) / 1_000_000,
    publicSpentUsd: (r?.spent_microdollars ?? 0) / 1_000_000,
    publicReservedUsd: (r?.reserved_microdollars ?? 0) / 1_000_000,
    devCapUsd: (r?.dev_cap_microdollars ?? 3_000_000) / 1_000_000,
    devSpentUsd: (r?.dev_spent_microdollars ?? 0) / 1_000_000,
  };
}

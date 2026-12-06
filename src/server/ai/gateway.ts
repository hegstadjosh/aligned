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
export const IP_HOURLY_PACK_LIMIT = 18;
export const IP_HOURLY_TURN_LIMIT = 120;

// Pricing in microdollars per 1M tokens (1,000,000 microdollars = $1.00)
// Gemini 2.5 Flash: $0.15/1M input, $0.60/1M output (conservative 2x safety buffer applied on estimate)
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
  const fwd =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "local";
  const firstIp = fwd.split(",")[0]?.trim() || "local";
  return createHash("sha256").update(`aligned-ip-v1:${firstIp}`).digest("hex").slice(0, 24);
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

export function getEmbeddingModel(byok: ByokCredentials | null) {
  const apiKey =
    byok?.provider === "google" ? byok.apiKey : process.env.GOOGLE_GENERATIVE_AI_API_KEY;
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
  if (params.byok) {
    return {
      bucket: "byok",
      reservedMicrodollars: 0,
      userId: params.userId,
      ipHash: params.ipHash,
      operation: params.operation,
      modelName: `byok:${params.byok.provider}`,
    };
  }

  const db = getDb();
  const bucket = params.bucket ?? "public";

  if (bucket === "public") {
    if (!params.userId) {
      throw new SpendGuardError(
        "AUTH_REQUIRED",
        "Sign in with Google or email to run AI generation, or add your own API key in BYOK settings.",
        401,
      );
    }

    if (params.tier !== "vip") {
      if (params.kind === "pack" && params.packsGenerated >= FREE_TIER_MAX_PACKS) {
        throw new SpendGuardError(
          "QUOTA_EXCEEDED",
          `You have used all ${FREE_TIER_MAX_PACKS} free Study Pack generations. Paste your own Gemini, OpenAI, or Anthropic key in BYOK Settings to keep generating with zero limits.`,
          429,
        );
      }
      if (params.kind === "turn" && params.tutorTurnsUsed >= FREE_TIER_MAX_TUTOR_TURNS) {
        throw new SpendGuardError(
          "QUOTA_EXCEEDED",
          `You have used all ${FREE_TIER_MAX_TUTOR_TURNS} free tutor and rubric grading turns. Add a browser-only API key in BYOK Settings for unlimited turns.`,
          429,
        );
      }
    }

    // Shared-NAT safe hourly burst check per hashed IP
    const hourlyLimit = params.kind === "pack" ? IP_HOURLY_PACK_LIMIT : IP_HOURLY_TURN_LIMIT;
    const recentRows = await db.execute<{ cnt: number }>(sql`
      SELECT count(*)::int AS cnt
      FROM aligned_v2.usage_ledger
      WHERE ip_hash = ${params.ipHash}
        AND bucket = 'public'
        AND operation = ${params.operation}
        AND created_at > now() - interval '1 hour'
    `);
    const cnt = Number(recentRows[0]?.cnt ?? 0);
    if (cnt >= hourlyLimit) {
      throw new SpendGuardError(
        "RATE_LIMITED",
        "Hourly network burst limit reached on this connection. Try again shortly or add your own browser API key in BYOK Settings.",
        429,
      );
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
      throw new SpendGuardError(
        "GLOBAL_CAP_REACHED",
        "AlignEd's public free AI pool has reached its hard safety cap. All flagship courses remain free, and you can paste your own Gemini, OpenAI, or Anthropic key in BYOK Settings for unlimited generation.",
        503,
      );
    }

    return {
      bucket: "public",
      reservedMicrodollars: est,
      userId: params.userId,
      ipHash: params.ipHash,
      operation: params.operation,
      modelName: "gemini-3.5-flash",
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
    throw new SpendGuardError(
      "GLOBAL_CAP_REACHED",
      "Dev/seed hard API cap reached ($3.00).",
      503,
    );
  }
  return {
    bucket: "dev_seed",
    reservedMicrodollars: est,
    userId: params.userId,
    ipHash: params.ipHash,
    operation: params.operation,
    modelName: "gemini-3.5-flash",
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

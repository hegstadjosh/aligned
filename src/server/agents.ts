import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getUserById, type SessionUser } from "@/server/auth";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // avoids O/0, I/1
const CODE_LENGTH = 8;
const CODE_TTL_MS = 10 * 60 * 1000;
export const AGENT_TOKEN_PREFIX = "alnd_";

export function hashAgentToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function normalizePairingCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]/g, "");
}

export function formatPairingCode(code: string): string {
  const c = normalizePairingCode(code);
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

export async function issuePairingCode(userId: string, agentName = "Your AI agent") {
  const bytes = randomBytes(CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[(bytes[i] ?? 0) & 31];
  }
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  const db = getDb();
  await db.insert(schema.agentPairingCodes).values({
    code,
    userId,
    agentName: agentName.trim().slice(0, 60) || "Your AI agent",
    expiresAt,
  });
  return {
    code: formatPairingCode(code),
    rawCode: code,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function claimPairingCode(
  rawCode: string,
  deviceName = "Agent",
  agentName?: string,
): Promise<{
  token: string;
  agent: { id: string; agentName: string; deviceName: string; tokenPrefix: string };
} | null> {
  const code = normalizePairingCode(rawCode);
  if (!/^[A-Z2-9]{8}$/.test(code)) return null;

  const db = getDb();
  // Atomic single-use claim: only succeeds if unclaimed and unexpired
  const [claimed] = await db
    .update(schema.agentPairingCodes)
    .set({ claimedAt: new Date() })
    .where(
      and(
        eq(schema.agentPairingCodes.code, code),
        isNull(schema.agentPairingCodes.claimedAt),
        sql`${schema.agentPairingCodes.expiresAt} > now()`,
      ),
    )
    .returning();

  if (!claimed) return null;

  const rawToken = AGENT_TOKEN_PREFIX + randomBytes(28).toString("base64url");
  const tokenHash = hashAgentToken(rawToken);
  const tokenPrefix = rawToken.slice(0, 12);

  const [created] = await db
    .insert(schema.agentTokens)
    .values({
      userId: claimed.userId,
      agentName: (agentName?.trim() || claimed.agentName).slice(0, 60),
      deviceName: deviceName.trim().slice(0, 80) || "Agent",
      tokenPrefix,
      tokenHash,
    })
    .returning();

  if (!created) return null;

  return {
    token: rawToken,
    agent: {
      id: created.id,
      agentName: created.agentName,
      deviceName: created.deviceName,
      tokenPrefix: created.tokenPrefix,
    },
  };
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return /^alnd_[A-Za-z0-9_-]{20,}$/.test(token) ? token : null;
}

export async function resolveAgentFromRequest(
  req: Request,
): Promise<{ user: SessionUser; tokenId: string; agentName: string } | null> {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;
  return resolveAgentByRawToken(rawToken);
}

export async function resolveAgentByRawToken(
  rawToken: string,
): Promise<{ user: SessionUser; tokenId: string; agentName: string } | null> {
  if (!/^alnd_[A-Za-z0-9_-]{20,}$/.test(rawToken)) return null;
  const db = getDb();
  const hash = hashAgentToken(rawToken);

  const [row] = await db
    .select()
    .from(schema.agentTokens)
    .where(and(eq(schema.agentTokens.tokenHash, hash), isNull(schema.agentTokens.revokedAt)))
    .limit(1);

  if (!row) return null;
  const user = await getUserById(row.userId);
  if (!user) return null;

  // Debounced conditional lastUsedAt update that never un-revokes a revoked key
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 300_000) {
    await db
      .update(schema.agentTokens)
      .set({ lastUsedAt: new Date() })
      .where(and(eq(schema.agentTokens.id, row.id), isNull(schema.agentTokens.revokedAt)));
  }

  return { user, tokenId: row.id, agentName: row.agentName };
}

export async function listUserAgents(userId: string) {
  const db = getDb();
  return db
    .select({
      id: schema.agentTokens.id,
      agentName: schema.agentTokens.agentName,
      deviceName: schema.agentTokens.deviceName,
      tokenPrefix: schema.agentTokens.tokenPrefix,
      lastUsedAt: schema.agentTokens.lastUsedAt,
      createdAt: schema.agentTokens.createdAt,
      revokedAt: schema.agentTokens.revokedAt,
    })
    .from(schema.agentTokens)
    .where(and(eq(schema.agentTokens.userId, userId), isNull(schema.agentTokens.revokedAt)))
    .orderBy(desc(schema.agentTokens.createdAt));
}

export async function revokeUserAgent(userId: string, tokenId: string): Promise<boolean> {
  const db = getDb();
  const res = await db
    .update(schema.agentTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.agentTokens.id, tokenId), eq(schema.agentTokens.userId, userId)))
    .returning({ id: schema.agentTokens.id });
  return res.length > 0;
}

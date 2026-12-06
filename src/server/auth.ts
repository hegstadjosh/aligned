import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";

const scrypt = promisify(scryptCb) as (
  pw: string,
  salt: Buffer,
  len: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = "alnd_session";
export const OAUTH_STATE_COOKIE = "alnd_oauth_state";
export const GUEST_PACKS_COOKIE = "aligned_guest_packs";
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
}

function getSessionSecret(): string {
  const s = process.env.ALIGNED_SESSION_SECRET || process.env.AUTH_SECRET;
  if (s && s.length >= 24) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ALIGNED_SESSION_SECRET is required in production");
  }
  return "dev-aligned-session-secret-local-only-32ch";
}

function signHmac(payload: string): string {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function makeSessionToken(userId: string): string {
  const exp = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${signHmac(payload)}`;
}

export function verifySessionToken(raw: string | undefined): string | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  if (!userId || !expStr || !sig) return null;
  const expected = signHmac(`${userId}.${expStr}`);
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  return userId;
}

export function sessionCookieConfig() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  };
}

export function encodeGuestSlugsCookie(slugs: string[]): string {
  const clean = Array.from(
    new Set(slugs.map((s) => s.trim()).filter((s) => /^[a-z0-9_-]{4,96}$/i.test(s))),
  ).slice(0, 8);
  const payload = Buffer.from(JSON.stringify(clean), "utf8").toString("base64url");
  return `${payload}.${signHmac(`guest:${payload}`)}`;
}

export function decodeGuestSlugsCookie(raw: string | undefined): string[] {
  if (!raw) return [];
  const parts = raw.split(".");
  if (parts.length !== 2) return [];
  const [payload, sig] = parts;
  if (!payload || !sig) return [];
  const expected = signHmac(`guest:${payload}`);
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return [];
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is string => typeof s === "string" && /^[a-z0-9_-]{4,96}$/i.test(s))
      .slice(0, 8);
  } catch {
    return [];
  }
}

export async function getGuestRecentSlugs(): Promise<string[]> {
  const jar = await cookies();
  return decodeGuestSlugsCookie(jar.get(GUEST_PACKS_COOKIE)?.value);
}

export async function appendGuestRecentSlug(slug: string): Promise<string> {
  const existing = await getGuestRecentSlugs();
  const next = [slug, ...existing.filter((s) => s !== slug)].slice(0, 8);
  return encodeGuestSlugsCookie(next);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, saltB64, keyB64] = stored.split("$");
  if (kind !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}

export async function getUserById(userId: string): Promise<SessionUser | null> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatarUrl,
    tier: row.tier === "vip" ? "vip" : "free",
    packsGenerated: row.packsGenerated,
    tutorTurnsUsed: row.tutorTurnsUsed,
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const userId = verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return getUserById(userId);
}

export async function upsertGoogleUser(profile: {
  email: string;
  name: string;
  avatarUrl?: string | null;
}): Promise<SessionUser> {
  const db = getDb();
  const email = profile.email.trim().toLowerCase();
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (existing) {
    if (profile.avatarUrl && profile.avatarUrl !== existing.avatarUrl) {
      await db
        .update(schema.users)
        .set({ avatarUrl: profile.avatarUrl, name: profile.name || existing.name })
        .where(eq(schema.users.id, existing.id));
    }
    return {
      id: existing.id,
      email: existing.email,
      name: profile.name || existing.name,
      avatarUrl: profile.avatarUrl ?? existing.avatarUrl,
      tier: existing.tier === "vip" ? "vip" : "free",
      packsGenerated: existing.packsGenerated,
      tutorTurnsUsed: existing.tutorTurnsUsed,
    };
  }

  const [created] = await db
    .insert(schema.users)
    .values({
      email,
      name: profile.name.trim() || email.split("@")[0] || "Learner",
      avatarUrl: profile.avatarUrl ?? null,
      tier: "free",
    })
    .returning();

  if (!created) throw new Error("Failed to create user account");

  // Seed a clean starter folder for the new user
  await db.insert(schema.folders).values({
    userId: created.id,
    name: "My Study Library",
    slug: "my-study-library",
    contextNote: "General personal study library. Focus on clear conceptual intuition, quantitative precision, and active retrieval.",
    sortOrder: 0,
  });

  return {
    id: created.id,
    email: created.email,
    name: created.name,
    avatarUrl: created.avatarUrl,
    tier: "free",
    packsGenerated: 0,
    tutorTurnsUsed: 0,
  };
}

export function isValidVipCode(rawCode: string): boolean {
  const cleaned = rawCode.trim();
  if (!cleaned) return false;
  const list = (process.env.ALIGNED_VIP_CODES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const inputHash = createHash("sha256").update(cleaned).digest();
  for (const candidate of list) {
    const candHash = createHash("sha256").update(candidate).digest();
    if (timingSafeEqual(inputHash, candHash)) return true;
  }
  return false;
}

const ALLOWED_HOSTS = new Set([
  "www.alnd.ai",
  "alnd.ai",
  "econ.nyc",
  "www.econ.nyc",
  "localhost:3000",
  "localhost:3100",
  "localhost:3117",
  "localhost:3119",
  "localhost:3123",
  "127.0.0.1:3000",
  "127.0.0.1:3100",
  "127.0.0.1:3117",
  "127.0.0.1:3119",
  "127.0.0.1:3123",
]);

export function getCanonicalOrigin(req: Request): string {
  const url = new URL(req.url);
  const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host)
    .split(",")[0]!
    .trim()
    .toLowerCase();

  if (rawHost === "alnd.ai" || rawHost === "econ.nyc" || rawHost === "www.econ.nyc") {
    return "https://www.alnd.ai";
  }
  if (rawHost === "www.alnd.ai") {
    return "https://www.alnd.ai";
  }
  if (/^[a-z0-9-]+\.vercel\.app$/.test(rawHost)) {
    return `https://${rawHost}`;
  }
  if (ALLOWED_HOSTS.has(rawHost) || /^(localhost|127\.0\.0\.1)(:\d{2,5})?$/.test(rawHost)) {
    return `http://${rawHost}`;
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return "https://www.alnd.ai";
}

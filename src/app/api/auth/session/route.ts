import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser, isValidVipCode, SESSION_COOKIE } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { FREE_TIER_MAX_PACKS, FREE_TIER_MAX_TUTOR_TURNS } from "@/server/ai/gateway";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({
    user,
    limits: {
      maxFreePacks: FREE_TIER_MAX_PACKS,
      maxFreeTutorTurns: FREE_TIER_MAX_TUTOR_TURNS,
    },
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in first to activate a VIP pass." }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { pass?: string };
  if (!body.pass || !isValidVipCode(body.pass)) {
    return NextResponse.json({ error: "Invalid VIP pass code." }, { status: 400 });
  }
  const db = getDb();
  await db.update(schema.users).set({ tier: "vip" }).where(eq(schema.users.id, user.id));
  return NextResponse.json({ ok: true, tier: "vip" });
}

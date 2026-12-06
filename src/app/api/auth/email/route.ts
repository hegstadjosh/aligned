import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/server/db";
import {
  hashPassword,
  makeSessionToken,
  SESSION_COOKIE,
  sessionCookieConfig,
  verifyPassword,
} from "@/server/auth";

const bodySchema = z.object({
  mode: z.enum(["signin", "signup"]),
  email: z.string().email().max(180),
  password: z.string().min(8).max(120),
  name: z.string().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email and an 8+ character password." },
      { status: 400 },
    );
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();

  if (parsed.data.mode === "signup") {
    const [existing] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Switch to Sign In." },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(schema.users)
      .values({
        email,
        name: parsed.data.name?.trim() || email.split("@")[0] || "Learner",
        passwordHash,
        tier: "free",
      })
      .returning();

    if (!created) {
      return NextResponse.json({ error: "Could not create account." }, { status: 500 });
    }

    await db.insert(schema.folders).values({
      userId: created.id,
      name: "My Study Library",
      slug: "my-study-library",
      contextNote:
        "General personal study library. Focus on clear conceptual intuition, quantitative precision, and active retrieval.",
      sortOrder: 0,
    });

    const res = NextResponse.json({
      user: {
        id: created.id,
        email: created.email,
        name: created.name,
        tier: created.tier,
        packsGenerated: 0,
        tutorTurnsUsed: 0,
      },
    });
    res.cookies.set(SESSION_COOKIE, makeSessionToken(created.id), sessionCookieConfig());
    return res;
  }

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (!user || !user.passwordHash) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      tier: user.tier,
      packsGenerated: user.packsGenerated,
      tutorTurnsUsed: user.tutorTurnsUsed,
    },
  });
  res.cookies.set(SESSION_COOKIE, makeSessionToken(user.id), sessionCookieConfig());
  return res;
}

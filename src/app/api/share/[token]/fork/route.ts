import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { forkPackForUser } from "@/server/packs";

export async function POST(
  _req: Request,
  context: { params: Promise<{ token: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to fork this Course Pack into your library." },
      { status: 401 },
    );
  }
  const { token } = await context.params;
  const db = getDb();
  const [link] = await db
    .select()
    .from(schema.shareLinks)
    .where(and(eq(schema.shareLinks.token, token), isNull(schema.shareLinks.revokedAt)))
    .limit(1);

  if (!link || link.permission !== "fork") {
    return NextResponse.json({ error: "This share link does not allow forking." }, { status: 403 });
  }
  if (link.expiresAt && link.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "This share link has expired." }, { status: 410 });
  }

  const forked = await forkPackForUser(link.packId, user.id);
  if (!forked) {
    return NextResponse.json({ error: "Could not fork pack." }, { status: 500 });
  }

  return NextResponse.json({ slug: forked.slug, id: forked.id }, { status: 201 });
}

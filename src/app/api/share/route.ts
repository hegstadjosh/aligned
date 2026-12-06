import { NextResponse } from "next/server";
import { z } from "zod";
import { getCanonicalOrigin, getCurrentUser } from "@/server/auth";
import { createPackShareLink } from "@/server/packs";

const shareSchema = z.object({
  packId: z.string().uuid(),
  permission: z.enum(["view", "interact", "fork"]).default("fork"),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to create a share link." }, { status: 401 });
  }
  const parsed = shareSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid share request." }, { status: 400 });
  }

  const created = await createPackShareLink(parsed.data.packId, user.id, parsed.data.permission);
  if (!created) {
    return NextResponse.json({ error: "Pack not found or not shareable." }, { status: 404 });
  }

  const origin = getCanonicalOrigin(req);
  return NextResponse.json({
    token: created.token,
    url: `${origin}/s/${created.token}`,
    permission: created.permission,
  });
}

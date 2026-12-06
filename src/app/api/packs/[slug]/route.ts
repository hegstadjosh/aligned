import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug } from "@/server/packs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const pack = await getHydratedPackBySlug(slug, user?.id ?? null);
  if (!pack) {
    return NextResponse.json({ error: "Study pack not found." }, { status: 404 });
  }
  return NextResponse.json({ pack });
}

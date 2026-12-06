import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { extractByokFromRequest, hashClientIp, SpendGuardError } from "@/server/ai/gateway";
import { generateExtraReviewCards } from "@/server/ai/generator";
import { getHydratedPackBySlug } from "@/server/packs";

export const maxDuration = 45;

const addCardsSchema = z.object({
  topicOrTranscript: z.string().min(20).max(4000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = addCardsSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a discussion or topic to turn into flashcards." }, { status: 400 });
  }

  const pack = await getHydratedPackBySlug(slug, user?.id ?? null, true);
  if (!pack) {
    return NextResponse.json({ error: "Study kit not found." }, { status: 404 });
  }

  if (pack.isFlagship && (!user || pack.userId !== user.id)) {
    return NextResponse.json(
      { error: "Fork or create your own study kit to add custom flashcards." },
      { status: 403 },
    );
  }

  try {
    const inserted = await generateExtraReviewCards({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      packId: pack.id,
      packTitle: pack.title,
      topicOrTranscript: parsed.data.topicOrTranscript,
      byok,
    });

    return NextResponse.json({ addedCount: inserted.length }, { status: 201 });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Add cards error:", err);
    return NextResponse.json({ error: "Could not generate flashcards." }, { status: 500 });
  }
}

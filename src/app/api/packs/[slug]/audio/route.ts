import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { extractByokFromRequest, hashClientIp, SpendGuardError } from "@/server/ai/gateway";
import { generateAudioSeminarForPack } from "@/server/ai/generator";
import { getHydratedPackBySlug } from "@/server/packs";

export const maxDuration = 45;

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const pack = await getHydratedPackBySlug(slug, user?.id ?? null, true);
  if (!pack) {
    return NextResponse.json({ error: "Study kit not found." }, { status: 404 });
  }

  if (pack.audioBriefing) {
    return NextResponse.json({ audioBriefing: pack.audioBriefing });
  }

  try {
    const audioBriefing = await generateAudioSeminarForPack({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      packId: pack.id,
      packTitle: pack.title,
      subject: pack.subject,
      chunks: pack.sourceChunks,
      byok,
    });

    return NextResponse.json({ audioBriefing }, { status: 201 });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Audio seminar generation error:", err);
    return NextResponse.json(
      { error: "Could not generate audio seminar. Please try again." },
      { status: 500 },
    );
  }
}

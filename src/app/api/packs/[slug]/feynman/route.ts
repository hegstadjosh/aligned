import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { extractByokFromRequest, hashClientIp, SpendGuardError } from "@/server/ai/gateway";
import { hybridSearchChunks } from "@/server/ai/ingest";
import { evaluateFeynmanExplanation } from "@/server/ai/generator";
import { getHydratedPackBySlug } from "@/server/packs";

export const maxDuration = 45;

const feynmanReqSchema = z.object({
  conceptLabel: z.string().min(1).max(180),
  explanation: z.string().min(20).max(4000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = feynmanReqSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Write or dictate at least a couple of sentences (20+ characters) before checking." },
      { status: 400 },
    );
  }

  const pack = await getHydratedPackBySlug(slug, user?.id ?? null, true);
  if (!pack) {
    return NextResponse.json({ error: "Study kit not found." }, { status: 404 });
  }

  try {
    const retrieved = pack.sourceId
      ? await hybridSearchChunks({
          sourceId: pack.sourceId,
          query: `${parsed.data.conceptLabel} ${parsed.data.explanation.slice(0, 200)}`,
          limit: 5,
          byok,
        })
      : [];

    const evaluation = await evaluateFeynmanExplanation({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      packTitle: pack.title,
      subject: pack.subject,
      conceptLabel: parsed.data.conceptLabel,
      explanation: parsed.data.explanation,
      sourcePassages: retrieved,
      byok,
    });

    return NextResponse.json({ evaluation });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Feynman evaluation error:", err);
    return NextResponse.json({ error: "Could not evaluate explanation. Try again." }, { status: 500 });
  }
}

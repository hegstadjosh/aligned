import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug } from "@/server/packs";
import { extractByokFromRequest, hashClientIp, SpendGuardError } from "@/server/ai/gateway";
import { gradeProblemResponse } from "@/server/ai/generator";

const gradeSchema = z.object({
  problemId: z.string().min(1),
  answer: z.string().min(10).max(5000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = gradeSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Write at least a brief response (10+ characters) for rubric grading." },
      { status: 400 },
    );
  }

  const pack = await getHydratedPackBySlug(slug, user?.id ?? null);
  const problem = pack?.problemSet?.problems.find((p) => p.id === parsed.data.problemId);
  if (!pack || !problem) {
    return NextResponse.json({ error: "Problem not found." }, { status: 404 });
  }

  try {
    const grade = await gradeProblemResponse({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      problemTitle: problem.title,
      promptText: problem.synthesisPrompt,
      modelAnswer: problem.modelAnswer,
      rubricCriteria: problem.rubricCriteria,
      studentAnswer: parsed.data.answer,
      byok,
    });
    return NextResponse.json({ grade });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not grade response." },
      { status: 500 },
    );
  }
}

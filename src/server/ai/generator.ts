import "server-only";
import { generateObject } from "ai";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/server/db";
import {
  type ByokCredentials,
  enforceAndReserveSpend,
  getChatModel,
  getFallbackChatModel,
  googleThinkingOptions,
  settleSpend,
} from "@/server/ai/gateway";
import { generatedPackBundleSchema, type GeneratedPackBundle } from "@/lib/schemas/pack";
import type { ChunkRecord } from "@/server/ai/ingest";

export async function generateStudyPackFromChunks(params: {
  packId: string;
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  title: string;
  chunks: Array<ChunkRecord & { id: string }>;
  figureLabels: string[];
  folderContextText: string;
  byok: ByokCredentials | null;
  bucket?: "public" | "dev_seed";
}): Promise<GeneratedPackBundle> {
  const db = getDb();

  const updateProgress = async (
    status: string,
    progressStep: string,
    progressPct: number,
  ) => {
    await db
      .update(schema.packs)
      .set({ status, progressStep, progressPct, updatedAt: new Date() })
      .where(eq(schema.packs.id, params.packId));
  };

  await updateProgress("synthesizing", "Reserving AI budget and preparing source context", 30);

  const reservation = await enforceAndReserveSpend({
    userId: params.userId,
    tier: params.tier,
    packsGenerated: params.packsGenerated,
    tutorTurnsUsed: params.tutorTurnsUsed,
    ipHash: params.ipHash,
    kind: "pack",
    operation: "generate_pack",
    estimatedMicrodollars: 35_000, // $0.035 conservative estimate
    byok: params.byok,
    bucket: params.bucket ?? "public",
  });

  let { model, modelName } = getChatModel(params.byok);
  const excerptText = params.chunks
    .slice(0, 14)
    .map(
      (c, i) =>
        `[Chunk ${i} | Page ${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1800)}`,
    )
    .join("\n\n");

  const prompt = `You are AlignEd, an expert university instructor and cognitive-science curriculum designer.
Transform the source material below into a rigorous, deeply interactive Study Pack.

CRITICAL STYLE & QUALITY RULES:
- Never use em-dashes or en-dashes. Use colons, periods, commas, or parentheses.
- Write crisp, concrete, textbook-grade prose with LaTeX math ($...$ inline, $$...$$ display on its own lines).
- Cite source passages using [cite:0], [cite:1], etc. matching the chunk numbers provided.
- Choose the most authentic interactiveLab.type for this material:
  * Use "supply_demand_equilibrium" for markets, prices, taxes, elasticity, surpluses, or equilibrium shifts.
  * Use "payoff_matrix" for game theory, strategic interaction, competition, bargaining, or incentives.
  * Use "function_explorer" for calculus, optimization, utility/production curves, ML loss landscapes, or growth dynamics.
  * Use "process_stepper" for multi-stage causal mechanisms, algorithms, historical/institutional pipelines, or biology/policy chains.
- Worked problems MUST use Kazemitabaar's T7 Lead-and-Reveal pedagogy: every step asks a crisp strategic multiple-choice decision BEFORE revealing the derivation, plus a structured point rubric at the end.
- Generate 8 to 12 diverse reviewItems spanning flashcard, mcq, cloze, and mini_problem kinds, tagged to the exact conceptKey values from studyGuide.keyConcepts.
- Never invent source claims that contradict the reading.

${params.folderContextText ? `CURRICULUM / FOLDER CONTEXT:\n${params.folderContextText}\n\n` : ""}
${params.figureLabels.length > 0 ? `EXTRACTED FIGURES AVAILABLE: ${params.figureLabels.join(", ")}\n\n` : ""}
TITLE HINT: ${params.title}

SOURCE PASSAGES:
${excerptText}`;

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;

  try {
    await updateProgress(
      "synthesizing",
      "Synthesizing cited study guide, interactive lab, Lead-and-Reveal problems, and FSRS-5 deck",
      60,
    );

    let result;
    try {
      result = await generateObject({
        model,
        schema: generatedPackBundleSchema,
        prompt,
        temperature: 0.35,
        providerOptions: googleThinkingOptions(params.byok, "low"),
      });
    } catch (primaryErr) {
      const fallback = !params.byok ? getFallbackChatModel() : null;
      if (!fallback) throw primaryErr;
      model = fallback.model;
      modelName = fallback.modelName;
      result = await generateObject({
        model,
        schema: generatedPackBundleSchema,
        prompt,
        temperature: 0.3,
        providerOptions: googleThinkingOptions(null, "minimal"),
      });
    }

    inputTokens = result.usage?.inputTokens ?? 0;
    outputTokens = result.usage?.outputTokens ?? 0;
    succeeded = true;

    const bundle = result.object;

    await updateProgress("synthesizing", "Saving study artifacts and FSRS-5 review queue", 88);

    const chunkIdList = params.chunks.map((c) => c.id);

    await db.insert(schema.artifacts).values([
      {
        packId: params.packId,
        kind: "study_guide",
        title: "Cited Study Guide",
        orderIndex: 0,
        contentJson: bundle.studyGuide,
        sourceChunkIds: chunkIdList,
      },
      {
        packId: params.packId,
        kind: "interactive_lab",
        title: bundle.interactiveLab.title,
        orderIndex: 1,
        contentJson: bundle.interactiveLab,
        sourceChunkIds: chunkIdList,
      },
      {
        packId: params.packId,
        kind: "problem_set",
        title: "Worked Problem Set (Lead-and-Reveal)",
        orderIndex: 2,
        contentJson: bundle.problemSet,
        sourceChunkIds: chunkIdList,
      },
    ]);

    if (bundle.reviewItems.length > 0) {
      await db.insert(schema.reviewItems).values(
        bundle.reviewItems.map((item, idx) => ({
          packId: params.packId,
          conceptKey: item.conceptKey,
          conceptLabel: item.conceptLabel,
          kind: item.prompt.kind,
          promptJson: item.prompt,
          orderIndex: idx,
        })),
      );
    }

    await db
      .update(schema.packs)
      .set({
        title: bundle.title,
        subtitle: bundle.subtitle,
        subject: bundle.subject,
        difficulty: bundle.difficulty,
        status: "ready",
        progressStep: "Ready",
        progressPct: 100,
        summaryJson: {
          conceptCount: bundle.studyGuide.keyConcepts.length,
          problemCount: bundle.problemSet.problems.length,
          reviewCount: bundle.reviewItems.length,
          labType: bundle.interactiveLab.type,
        },
        updatedAt: new Date(),
      })
      .where(eq(schema.packs.id, params.packId));

    if (params.userId && reservation.bucket === "public") {
      await db
        .update(schema.users)
        .set({ packsGenerated: sql`${schema.users.packsGenerated} + 1` })
        .where(eq(schema.users.id, params.userId));
    }

    return bundle;
  } catch (err) {
    await updateProgress(
      "failed",
      err instanceof Error ? err.message.slice(0, 180) : "Generation failed",
      0,
    );
    throw err;
  } finally {
    await settleSpend(reservation, {
      inputTokens,
      outputTokens,
      modelName,
      succeeded,
    });
  }
}

export const rubricGradeSchema = z.object({
  totalScore: z.number().min(0),
  maxScore: z.number().min(1),
  summaryFeedback: z.string(),
  criterionResults: z.array(
    z.object({
      criterion: z.string(),
      earnedPoints: z.number().min(0),
      maxPoints: z.number().min(1),
      note: z.string(),
    }),
  ),
  nextHint: z.string(),
});

export async function gradeProblemResponse(params: {
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  problemTitle: string;
  promptText: string;
  modelAnswer: string;
  rubricCriteria: Array<{ criterion: string; points: number }>;
  studentAnswer: string;
  byok: ByokCredentials | null;
}) {
  const reservation = await enforceAndReserveSpend({
    userId: params.userId,
    tier: params.tier,
    packsGenerated: params.packsGenerated,
    tutorTurnsUsed: params.tutorTurnsUsed,
    ipHash: params.ipHash,
    kind: "turn",
    operation: "rubric_grade",
    estimatedMicrodollars: 8_000,
    byok: params.byok,
  });

  let { model, modelName } = getChatModel(params.byok);
  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;

  try {
    const res = await generateObject({
      model,
      schema: rubricGradeSchema,
      temperature: 0.2,
      providerOptions: googleThinkingOptions(params.byok, "low"),
      prompt: `Grade the student's synthesis response strictly against the rubric. Never use em-dashes or en-dashes.

PROBLEM: ${params.problemTitle}
PROMPT: ${params.promptText}
MODEL ANSWER: ${params.modelAnswer}
RUBRIC:
${params.rubricCriteria.map((c, i) => `${i + 1}. (${c.points} pts) ${c.criterion}`).join("\n")}

STUDENT ANSWER:
${params.studentAnswer.slice(0, 4000)}`,
    });
    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;

    if (params.userId && reservation.bucket === "public") {
      const db = getDb();
      await db
        .update(schema.users)
        .set({ tutorTurnsUsed: sql`${schema.users.tutorTurnsUsed} + 1` })
        .where(eq(schema.users.id, params.userId));
    }
    return res.object;
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

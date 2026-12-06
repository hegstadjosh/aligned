import "server-only";
import { generateObject } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/server/db";
import {
  type ByokCredentials,
  enforceAndReserveSpend,
  getChatModel,
  getFallbackChatModel,
  googleThinkingOptions,
  settleSpend,
  type SpendReservation,
} from "@/server/ai/gateway";
import {
  audioBriefingSchema,
  feynmanEvaluationSchema,
  problemSetSchema,
  reviewItemPromptSchema,
  studyGuideSchema,
  type AudioBriefingData,
  type FeynmanEvaluationData,
  type GeneratedPackBundle,
} from "@/lib/schemas/pack";
import {
  comparisonMatrixLabSchema,
  conceptMapLabSchema,
  interactiveLabSchema,
  processStepperLabSchema,
} from "@/lib/schemas/labs";
import type { ChunkRecord } from "@/server/ai/ingest";

const corePackGenerationSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  subject: z.string(),
  difficulty: z.enum(["Foundations", "Intermediate", "Advanced"]),
  studyGuide: studyGuideSchema,
  problemSet: problemSetSchema,
  reviewItems: z.array(
    z.object({
      conceptKey: z.string(),
      conceptLabel: z.string(),
      prompt: reviewItemPromptSchema,
    }),
  ),
});

export interface GenerationOptions {
  guideStyle?: "full" | "condensed" | "exam";
  visualPreference?: "auto" | "concept_map" | "comparison_matrix" | "process_stepper" | "quantitative";
  cardCount?: number;
  difficulty?: "Foundations" | "Intermediate" | "Advanced";
  focusPrompt?: string;
  includeAudio?: boolean;
}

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
  preReservation?: SpendReservation;
  options?: GenerationOptions;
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

  await updateProgress("synthesizing", "Preparing your source passages", 30);

  const reservation =
    params.preReservation ??
    (await enforceAndReserveSpend({
      userId: params.userId,
      tier: params.tier,
      packsGenerated: params.packsGenerated,
      tutorTurnsUsed: params.tutorTurnsUsed,
      ipHash: params.ipHash,
      kind: "pack",
      operation: "generate_pack",
      estimatedMicrodollars: 35_000,
      byok: params.byok,
      bucket: params.bucket ?? "public",
    }));

  const excerptText = params.chunks
    .slice(0, 14)
    .map(
      (c, i) =>
        `[Chunk ${i} | Page ${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1800)}`,
    )
    .join("\n\n");

  const opts = params.options ?? {};
  const styleDirective =
    opts.guideStyle === "condensed"
      ? "STYLE: CONDENSED MAN-PAGE REFERENCE. Strip all filler and classroom warm-up. Preserve every factual rule, definition, mechanism, edge case, and exam gotcha in tight reference prose with clear bullets."
      : opts.guideStyle === "exam"
        ? "STYLE: EXAM CRAM BRIEF. Focus relentlessly on testable claims, contrasts, likely trick questions, and high-yield synthesis."
        : "STYLE: FULL STUDY GUIDE. Write a clear narrative overview, a short-on-time reading triage table, verbatim must-know quotes or core rules, and thorough cited sections.";

  const visualDirective =
    opts.visualPreference === "concept_map"
      ? 'Set interactiveLab.type = "concept_map" with 5 to 7 connected concepts and meaningful labeled edges.'
      : opts.visualPreference === "comparison_matrix"
        ? 'Set interactiveLab.type = "comparison_matrix" comparing 2 to 4 key authors, theories, cases, or methods across 3 to 4 sharp dimensions.'
        : opts.visualPreference === "process_stepper"
          ? 'Set interactiveLab.type = "process_stepper" walking through 4 to 5 clear stages or causal steps.'
          : opts.visualPreference === "quantitative"
            ? 'Choose "supply_demand_equilibrium", "payoff_matrix", or "function_explorer" if the reading models markets, strategic payoffs, or mathematical curves; otherwise use "concept_map".'
            : `Choose the single most natural interactiveLab.type for this material's actual subject:
  * Use "concept_map" for conceptual essays, philosophy, literature, history, law, sociology, biology, business, or general nonfiction where ideas, people, or factors connect.
  * Use "comparison_matrix" when the reading contrasts 2 to 4 thinkers, theories, eras, legal cases, architectures, or methods.
  * Use "process_stepper" for multi-stage timelines, biological pathways, algorithms, hardware pipelines, or policy sequences.
  * Use "supply_demand_equilibrium", "payoff_matrix", or "function_explorer" ONLY when the source text explicitly models market supply/demand, game-theory payoffs, or a mathematical function.`;

  const targetCards = Math.min(20, Math.max(6, opts.cardCount ?? 10));
  const includeAudio = opts.includeAudio !== false;

  const prompt = `You are AlignEd, an expert educator and curriculum designer across all disciplines (humanities, social sciences, biology, computer science, law, economics, math, and general nonfiction).
Transform the source material below into a deep, accurate, genuinely useful Study Kit.

CRITICAL STYLE & QUALITY RULES:
- Never use em-dashes or en-dashes. Use colons, periods, commas, or parentheses.
- Write crisp, clear, engaging prose in plain human English. Use LaTeX math ($...$ inline, $$...$$ display) ONLY if the material genuinely contains formulas or quantitative notation.
- Cite source passages inline using [cite:0], [cite:1], etc. matching the chunk numbers provided.
- Always include studyGuide.readingTriage (3 to 4 prioritized sections with estMinutes), studyGuide.mustKnowQuotesOrRules (2 to 4 crisp quotes, definitions, or rules with sourceRef), and section examTrap notes where useful.
- ${styleDirective}
- ${visualDirective}
- Optionally include secondaryVisual if a second distinct visual (such as a concept_map paired with a comparison_matrix or process_stepper) genuinely clarifies the reading.
- Practice problems MUST be adapted to the subject (source analysis or essay synthesis for humanities/law, debugging/trace for CS, mechanism troubleshooting for bio/science, worked derivations for quant). Every step asks the learner to commit to a key reasoning move BEFORE revealing the full explanation, followed by a transparent point rubric.
- Generate ${targetCards} diverse reviewItems spanning flashcard, mcq, cloze, and mini_problem kinds, tagged to the exact conceptKey values from studyGuide.keyConcepts.
- ${includeAudio ? 'Include audioBriefing: a lively 8-to-10-turn 2-host study seminar between "Alex" (curious, sharp questioner who asks what students actually get confused on) and "Sam" (clear explainer using concrete analogies and source citations).' : "Omit audioBriefing."}
- Never invent source claims that contradict the reading.
${opts.difficulty ? `- Target difficulty level: ${opts.difficulty}.` : ""}
${opts.focusPrompt ? `- User custom focus instructions: ${opts.focusPrompt}` : ""}

${params.folderContextText ? `COURSE / FOLDER MEMORY:\n${params.folderContextText}\n\n` : ""}
${params.figureLabels.length > 0 ? `EXTRACTED FIGURES AVAILABLE: ${params.figureLabels.join(", ")}\n\n` : ""}
TITLE HINT: ${params.title}

SOURCE PASSAGES:
${excerptText}`;

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;
  let modelName = reservation.modelName;

  try {
    const resolved = getChatModel(params.byok);
    let model = resolved.model;
    modelName = resolved.modelName;
    await updateProgress(
      "synthesizing",
      "Building cited study guide, visual breakdown, practice exam, and flashcards",
      60,
    );

    const visualSchemaChoice =
      opts.visualPreference === "concept_map"
        ? conceptMapLabSchema
        : opts.visualPreference === "comparison_matrix"
          ? comparisonMatrixLabSchema
          : opts.visualPreference === "process_stepper"
            ? processStepperLabSchema
            : opts.visualPreference === "quantitative"
              ? interactiveLabSchema
              : z.discriminatedUnion("type", [
                  conceptMapLabSchema,
                  comparisonMatrixLabSchema,
                  processStepperLabSchema,
                ]);

    const visualAndAudioSchema = includeAudio
      ? z.object({
          interactiveLab: visualSchemaChoice,
          audioBriefing: audioBriefingSchema,
        })
      : z.object({
          interactiveLab: visualSchemaChoice,
        });

    const visualPrompt = `You are AlignEd, an expert educator across all disciplines.
Create the interactive visual breakdown${includeAudio ? " and a lively 8-turn 2-host study seminar (Alex = sharp student questioner, Sam = clear explainer with source citations)" : ""} for the source reading below.

RULES:
- Never use em-dashes or en-dashes.
- ${visualDirective}
- Ground every node, cell, stage, and dialogue turn strictly in the provided passages with [§1], [§2] style citationRef labels.
${opts.focusPrompt ? `- User custom focus instructions: ${opts.focusPrompt}` : ""}

TITLE HINT: ${params.title}

SOURCE PASSAGES:
${excerptText}`;

    const runWithFallback = async <T extends z.ZodTypeAny>(schemaObj: T, p: string) => {
      try {
        return await generateObject({
          model,
          schema: schemaObj,
          prompt: p,
          temperature: 0.35,
          providerOptions: googleThinkingOptions(params.byok, "low"),
        });
      } catch (primaryErr) {
        const fallback = !params.byok ? getFallbackChatModel() : null;
        if (!fallback) throw primaryErr;
        model = fallback.model;
        modelName = fallback.modelName;
        return await generateObject({
          model,
          schema: schemaObj,
          prompt: p,
          temperature: 0.3,
          providerOptions: googleThinkingOptions(null, "minimal"),
        });
      }
    };

    const [coreResult, visualResult] = await Promise.all([
      runWithFallback(corePackGenerationSchema, prompt),
      runWithFallback(visualAndAudioSchema, visualPrompt),
    ]);

    inputTokens = (coreResult.usage?.inputTokens ?? 0) + (visualResult.usage?.inputTokens ?? 0);
    outputTokens = (coreResult.usage?.outputTokens ?? 0) + (visualResult.usage?.outputTokens ?? 0);
    succeeded = true;

    const visualObj = visualResult.object as {
      interactiveLab: GeneratedPackBundle["interactiveLab"];
      audioBriefing?: AudioBriefingData;
    };

    const bundle: GeneratedPackBundle = {
      ...coreResult.object,
      interactiveLab: visualObj.interactiveLab,
      audioBriefing: visualObj.audioBriefing,
    };

    await updateProgress("synthesizing", "Saving study kit artifacts and review deck", 88);

    const chunkIdList = params.chunks.map((c) => c.id);

    const artifactRows: Array<{
      packId: string;
      kind: string;
      title: string;
      orderIndex: number;
      contentJson: unknown;
      sourceChunkIds: string[];
    }> = [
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
        title: "Practice Exam & Rubric",
        orderIndex: 2,
        contentJson: bundle.problemSet,
        sourceChunkIds: chunkIdList,
      },
    ];

    if (bundle.secondaryVisual && bundle.secondaryVisual.type !== bundle.interactiveLab.type) {
      artifactRows.push({
        packId: params.packId,
        kind: "interactive_lab",
        title: bundle.secondaryVisual.title,
        orderIndex: 3,
        contentJson: bundle.secondaryVisual,
        sourceChunkIds: chunkIdList,
      });
    }

    if (bundle.audioBriefing) {
      artifactRows.push({
        packId: params.packId,
        kind: "audio_briefing",
        title: bundle.audioBriefing.title,
        orderIndex: 4,
        contentJson: bundle.audioBriefing,
        sourceChunkIds: chunkIdList,
      });
    }

    await db.insert(schema.artifacts).values(artifactRows);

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
          hasAudio: Boolean(bundle.audioBriefing),
        },
        updatedAt: new Date(),
      })
      .where(eq(schema.packs.id, params.packId));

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

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;
  let modelName = reservation.modelName;

  try {
    const resolved = getChatModel(params.byok);
    modelName = resolved.modelName;
    const res = await generateObject({
      model: resolved.model,
      schema: rubricGradeSchema,
      temperature: 0.2,
      providerOptions: googleThinkingOptions(params.byok, "low"),
      prompt: `Grade the learner's response strictly against the rubric. Never use em-dashes or en-dashes.

QUESTION: ${params.problemTitle}
PROMPT: ${params.promptText}
MODEL ANSWER: ${params.modelAnswer}
RUBRIC:
${params.rubricCriteria.map((c, i) => `${i + 1}. (${c.points} pts) ${c.criterion}`).join("\n")}

LEARNER ANSWER:
${params.studentAnswer.slice(0, 4000)}`,
    });
    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;

    return res.object;
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

export async function evaluateFeynmanExplanation(params: {
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  packTitle: string;
  subject: string;
  conceptLabel: string;
  explanation: string;
  sourcePassages: Array<{ chunkIndex: number; pageNumber: number; heading: string; content: string }>;
  byok: ByokCredentials | null;
}): Promise<FeynmanEvaluationData> {
  const reservation = await enforceAndReserveSpend({
    userId: params.userId,
    tier: params.tier,
    packsGenerated: params.packsGenerated,
    tutorTurnsUsed: params.tutorTurnsUsed,
    ipHash: params.ipHash,
    kind: "turn",
    operation: "feynman_coach",
    estimatedMicrodollars: 8_000,
    byok: params.byok,
  });

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;
  let modelName = reservation.modelName;

  try {
    const resolved = getChatModel(params.byok);
    modelName = resolved.modelName;
    const context = params.sourcePassages
      .map(
        (c) => `[cite:${c.chunkIndex} | p.${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1400)}`,
      )
      .join("\n\n");

    const res = await generateObject({
      model: resolved.model,
      schema: feynmanEvaluationSchema,
      temperature: 0.25,
      providerOptions: googleThinkingOptions(params.byok, "low"),
      prompt: `You are AlignEd's "Teach It Back" (Feynman) examiner for "${params.packTitle}" (${params.subject}).
The learner is explaining "${params.conceptLabel}" in their own words.
Compare their explanation strictly against the retrieved source passages below.
Rules:
- Never use em-dashes or en-dashes.
- Be honest, encouraging, and razor-sharp. Give a fair clarityScore (0 to 100).
- In whatYouNailed, list specific points they explained accurately.
- In whatYouMissed, list concrete omissions, vague leaps, or errors, and cite the source passage as "[cite:N]" inside point or citationRef when backed by the text.
- In sharperPhrasing, write a crisp 2-sentence exam-ready explanation they can model.
- In followUpQuestion, ask one sharp follow-up question that tests the exact nuance they missed.

SOURCE PASSAGES:
${context || "Use the concept title and disciplinary accuracy."}

LEARNER EXPLANATION:
${params.explanation.slice(0, 4000)}`,
    });

    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;
    return res.object;
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

export async function generateAudioSeminarForPack(params: {
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  packId: string;
  packTitle: string;
  subject: string;
  chunks: Array<{ chunkIndex: number; pageNumber: number; heading: string; content: string }>;
  byok: ByokCredentials | null;
}): Promise<AudioBriefingData> {
  const reservation = await enforceAndReserveSpend({
    userId: params.userId,
    tier: params.tier,
    packsGenerated: params.packsGenerated,
    tutorTurnsUsed: params.tutorTurnsUsed,
    ipHash: params.ipHash,
    kind: "turn",
    operation: "audio_seminar",
    estimatedMicrodollars: 9_000,
    byok: params.byok,
  });

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;
  let modelName = reservation.modelName;

  try {
    const resolved = getChatModel(params.byok);
    modelName = resolved.modelName;
    const excerpt = params.chunks
      .slice(0, 10)
      .map(
        (c) => `[Chunk ${c.chunkIndex} | p.${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1200)}`,
      )
      .join("\n\n");

    const res = await generateObject({
      model: resolved.model,
      schema: audioBriefingSchema,
      temperature: 0.45,
      providerOptions: googleThinkingOptions(params.byok, "low"),
      prompt: `Write a sharp, engaging 8-to-10-turn 2-host audio study seminar about "${params.packTitle}" (${params.subject}) grounded in the source passages below.
Hosts:
- Alex: sharp, curious student who asks the exact questions people get tripped up on and pushes for concrete examples.
- Sam: clear, vivid explainer who connects ideas, gives analogies, and references the reading naturally.
Rules:
- Never use em-dashes or en-dashes.
- Keep each turn 2 to 4 crisp spoken sentences (natural for voice playback, no markdown bullets or raw LaTeX backslashes).
- Set citationRef like "[§1]" or "p. 3" when a turn directly unpacks a specific passage.

SOURCE PASSAGES:
${excerpt}`,
    });

    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;

    const db = getDb();
    await db.insert(schema.artifacts).values({
      packId: params.packId,
      kind: "audio_briefing",
      title: res.object.title,
      orderIndex: 4,
      contentJson: res.object,
      sourceChunkIds: [],
    });

    return res.object;
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

const extraCardsSchema = z.object({
  cards: z
    .array(
      z.object({
        conceptKey: z.string(),
        conceptLabel: z.string(),
        prompt: reviewItemPromptSchema,
      }),
    )
    .min(2)
    .max(6),
});

export async function generateExtraReviewCards(params: {
  userId: string | null;
  tier: "free" | "vip";
  packsGenerated: number;
  tutorTurnsUsed: number;
  ipHash: string;
  packId: string;
  packTitle: string;
  topicOrTranscript: string;
  byok: ByokCredentials | null;
}) {
  const reservation = await enforceAndReserveSpend({
    userId: params.userId,
    tier: params.tier,
    packsGenerated: params.packsGenerated,
    tutorTurnsUsed: params.tutorTurnsUsed,
    ipHash: params.ipHash,
    kind: "turn",
    operation: "add_cards",
    estimatedMicrodollars: 6_000,
    byok: params.byok,
  });

  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;
  let modelName = reservation.modelName;

  try {
    const resolved = getChatModel(params.byok);
    modelName = resolved.modelName;
    const res = await generateObject({
      model: resolved.model,
      schema: extraCardsSchema,
      temperature: 0.35,
      providerOptions: googleThinkingOptions(params.byok, "low"),
      prompt: `Generate 4 high-yield active-recall review cards (mixing flashcard, cloze, and mcq) from this study discussion about "${params.packTitle}".
Never use em-dashes or en-dashes. Test real understanding, not trivia.

DISCUSSION / TOPIC:
${params.topicOrTranscript.slice(0, 3500)}`,
    });

    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;

    const db = getDb();
    const inserted = await db
      .insert(schema.reviewItems)
      .values(
        res.object.cards.map((c, idx) => ({
          packId: params.packId,
          conceptKey: c.conceptKey,
          conceptLabel: c.conceptLabel,
          kind: c.prompt.kind,
          promptJson: c.prompt,
          orderIndex: 100 + idx,
        })),
      )
      .returning();

    return inserted;
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

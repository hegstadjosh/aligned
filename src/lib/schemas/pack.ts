import { z } from "zod";
import { interactiveLabSchema } from "./labs";

export const studyGuideSchema = z.object({
  overview: z.string(),
  readingTriage: z
    .array(
      z.object({
        section: z.string(),
        focus: z.string(),
        estMinutes: z.number().int(),
      }),
    )
    .optional(),
  mustKnowQuotesOrRules: z
    .array(
      z.object({
        text: z.string(),
        sourceRef: z.string(),
        whyItMatters: z.string(),
      }),
    )
    .optional(),
  keyConcepts: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      oneLine: z.string(),
    }),
  ),
  sections: z.array(
    z.object({
      id: z.string(),
      heading: z.string(),
      bodyMarkdown: z.string(),
      takeaway: z.string(),
      examTrap: z.string().optional(),
      citationIndices: z.array(z.number().int()),
      figureLabel: z.string().optional(),
    }),
  ),
});

export const audioBriefingSchema = z.object({
  title: z.string(),
  durationLabel: z.string(),
  summary: z.string(),
  turns: z.array(
    z.object({
      speaker: z.enum(["Alex", "Sam"]),
      text: z.string(),
      citationRef: z.string().optional(),
    }),
  ),
});

export const feynmanEvaluationSchema = z.object({
  clarityScore: z.number().int(),
  verdict: z.string(),
  whatYouNailed: z.array(z.string()),
  whatYouMissed: z.array(
    z.object({
      point: z.string(),
      citationRef: z.string().optional(),
    }),
  ),
  sharperPhrasing: z.string(),
  followUpQuestion: z.string(),
});

export const leadAndRevealStepSchema = z.object({
  stepNumber: z.number().int(),
  title: z.string(),
  leadPrompt: z.string(),
  leadOptions: z.array(z.string()),
  correctOptionIndex: z.number().int(),
  leadFeedback: z.string(),
  revealedDerivation: z.string(),
});

export const workedProblemSchema = z.object({
  id: z.string(),
  title: z.string(),
  conceptKey: z.string(),
  difficulty: z.enum(["Core", "Applied", "Stretch"]),
  scenarioMarkdown: z.string(),
  steps: z.array(leadAndRevealStepSchema),
  synthesisPrompt: z.string(),
  modelAnswer: z.string(),
  rubricCriteria: z.array(
    z.object({
      criterion: z.string(),
      points: z.number().int(),
    }),
  ),
});

export const problemSetSchema = z.object({
  instructions: z.string(),
  problems: z.array(workedProblemSchema),
});

export const reviewItemPromptSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("flashcard"),
    front: z.string(),
    back: z.string(),
    hint: z.string().optional(),
    citationPage: z.number().int().optional(),
  }),
  z.object({
    kind: z.literal("mcq"),
    question: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
    citationPage: z.number().int().optional(),
  }),
  z.object({
    kind: z.literal("cloze"),
    promptWithBlank: z.string(),
    answer: z.string(),
    acceptableAliases: z.array(z.string()),
    explanation: z.string(),
    citationPage: z.number().int().optional(),
  }),
  z.object({
    kind: z.literal("mini_problem"),
    prompt: z.string(),
    solutionSteps: z.string(),
    keyResult: z.string(),
    citationPage: z.number().int().optional(),
  }),
]);

export const generatedPackBundleSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  subject: z.string(),
  difficulty: z.enum(["Foundations", "Intermediate", "Advanced"]),
  studyGuide: studyGuideSchema,
  interactiveLab: interactiveLabSchema,
  secondaryVisual: interactiveLabSchema.optional(),
  problemSet: problemSetSchema,
  audioBriefing: audioBriefingSchema.optional(),
  reviewItems: z
    .array(
      z.object({
        conceptKey: z.string(),
        conceptLabel: z.string(),
        prompt: reviewItemPromptSchema,
      }),
    )
    .min(1),
});

export type StudyGuideData = z.infer<typeof studyGuideSchema>;
export type AudioBriefingData = z.infer<typeof audioBriefingSchema>;
export type FeynmanEvaluationData = z.infer<typeof feynmanEvaluationSchema>;
export type ProblemSetData = z.infer<typeof problemSetSchema>;
export type WorkedProblemData = z.infer<typeof workedProblemSchema>;
export type ReviewItemPrompt = z.infer<typeof reviewItemPromptSchema>;
export type GeneratedPackBundle = z.infer<typeof generatedPackBundleSchema>;

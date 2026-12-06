import { z } from "zod";
import { interactiveLabSchema } from "./labs";

export const studyGuideSchema = z.object({
  overview: z.string(),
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
      citationIndices: z.array(z.number().int().min(0)).default([]),
      figureLabel: z.string().optional(),
    }),
  ),
});

export const leadAndRevealStepSchema = z.object({
  stepNumber: z.number().int().min(1),
  title: z.string(),
  leadPrompt: z.string(),
  leadOptions: z.array(z.string()).min(2).max(4),
  correctOptionIndex: z.number().int().min(0),
  leadFeedback: z.string(),
  revealedDerivation: z.string(),
});

export const workedProblemSchema = z.object({
  id: z.string(),
  title: z.string(),
  conceptKey: z.string(),
  difficulty: z.enum(["Core", "Applied", "Stretch"]),
  scenarioMarkdown: z.string(),
  steps: z.array(leadAndRevealStepSchema).min(2).max(4),
  synthesisPrompt: z.string(),
  modelAnswer: z.string(),
  rubricCriteria: z.array(
    z.object({
      criterion: z.string(),
      points: z.number().int().min(1),
    }),
  ),
});

export const problemSetSchema = z.object({
  instructions: z.string(),
  problems: z.array(workedProblemSchema).min(1).max(5),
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
    options: z.array(z.string()).min(2).max(4),
    correctIndex: z.number().int().min(0),
    explanation: z.string(),
    citationPage: z.number().int().optional(),
  }),
  z.object({
    kind: z.literal("cloze"),
    promptWithBlank: z.string(),
    answer: z.string(),
    acceptableAliases: z.array(z.string()).default([]),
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
  problemSet: problemSetSchema,
  reviewItems: z
    .array(
      z.object({
        conceptKey: z.string(),
        conceptLabel: z.string(),
        prompt: reviewItemPromptSchema,
      }),
    )
    .min(6)
    .max(16),
});

export type StudyGuideData = z.infer<typeof studyGuideSchema>;
export type ProblemSetData = z.infer<typeof problemSetSchema>;
export type WorkedProblemData = z.infer<typeof workedProblemSchema>;
export type ReviewItemPrompt = z.infer<typeof reviewItemPromptSchema>;
export type GeneratedPackBundle = z.infer<typeof generatedPackBundleSchema>;

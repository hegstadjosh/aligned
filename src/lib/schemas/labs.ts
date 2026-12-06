import { z } from "zod";

export const supplyDemandLabSchema = z.object({
  type: z.literal("supply_demand_equilibrium"),
  title: z.string(),
  subtitle: z.string(),
  xLabel: z.string(),
  yLabel: z.string(),
  demandIntercept: z.number(),
  demandSlope: z.number(),
  supplyIntercept: z.number(),
  supplySlope: z.number(),
  initialTax: z.number(),
  initialDemandShift: z.number(),
  initialSupplyShift: z.number(),
  initialPriceCap: z.number().nullable(),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()).min(1),
});

export const payoffMatrixLabSchema = z.object({
  type: z.literal("payoff_matrix"),
  title: z.string(),
  subtitle: z.string(),
  rowPlayer: z.string(),
  colPlayer: z.string(),
  rowStrategies: z.array(z.string()).min(2),
  colStrategies: z.array(z.string()).min(2),
  // 2x2 cells: [row][col] = [rowPayoff, colPayoff]
  basePayoffs: z.array(z.array(z.array(z.number()).min(2)).min(2)).min(2),
  slider: z.object({
    label: z.string(),
    unit: z.string(),
    min: z.number(),
    max: z.number(),
    step: z.number(),
    initial: z.number(),
    // Which cell/player moves with the slider
    target: z.enum(["temptation_both", "entry_cost", "defect_bonus"]),
  }),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()).min(1),
});

export const functionExplorerLabSchema = z.object({
  type: z.literal("function_explorer"),
  title: z.string(),
  subtitle: z.string(),
  preset: z.enum(["quadratic_loss", "cobb_douglas_isoquant", "logistic_growth"]),
  xLabel: z.string(),
  yLabel: z.string(),
  formulaLatex: z.string(),
  derivativeLatex: z.string(),
  xMin: z.number(),
  xMax: z.number(),
  initialA: z.number(),
  initialB: z.number(),
  initialProbeX: z.number(),
  aLabel: z.string(),
  bLabel: z.string(),
  aMin: z.number(),
  aMax: z.number(),
  bMin: z.number(),
  bMax: z.number(),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()).min(1),
});

export const processStepperLabSchema = z.object({
  type: z.literal("process_stepper"),
  title: z.string(),
  subtitle: z.string(),
  stages: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        summary: z.string(),
        equationLatex: z.string().optional(),
        metrics: z.array(z.object({ name: z.string(), value: z.string(), delta: z.string().optional() })),
        citationRef: z.string().optional(),
      }),
    )
    .min(1),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string(),
  }),
});

export const interactiveLabSchema = z.discriminatedUnion("type", [
  supplyDemandLabSchema,
  payoffMatrixLabSchema,
  functionExplorerLabSchema,
  processStepperLabSchema,
]);

export type InteractiveLabData = z.infer<typeof interactiveLabSchema>;
export type SupplyDemandLabData = z.infer<typeof supplyDemandLabSchema>;
export type PayoffMatrixLabData = z.infer<typeof payoffMatrixLabSchema>;
export type FunctionExplorerLabData = z.infer<typeof functionExplorerLabSchema>;
export type ProcessStepperLabData = z.infer<typeof processStepperLabSchema>;

import { z } from "zod";

export const supplyDemandLabSchema = z.object({
  type: z.literal("supply_demand_equilibrium"),
  title: z.string(),
  subtitle: z.string(),
  xLabel: z.string().default("Quantity (Q)"),
  yLabel: z.string().default("Price ($)"),
  demandIntercept: z.number().min(20).max(200),
  demandSlope: z.number().min(0.2).max(5),
  supplyIntercept: z.number().min(0).max(100),
  supplySlope: z.number().min(0.2).max(5),
  initialTax: z.number().min(0).max(50).default(0),
  initialDemandShift: z.number().min(-40).max(40).default(0),
  initialSupplyShift: z.number().min(-40).max(40).default(0),
  initialPriceCap: z.number().nullable().default(null),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2).max(4),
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
  rowStrategies: z.tuple([z.string(), z.string()]),
  colStrategies: z.tuple([z.string(), z.string()]),
  // 2x2 cells: [row][col] = [rowPayoff, colPayoff]
  basePayoffs: z.tuple([
    z.tuple([z.tuple([z.number(), z.number()]), z.tuple([z.number(), z.number()])]),
    z.tuple([z.tuple([z.number(), z.number()]), z.tuple([z.number(), z.number()])]),
  ]),
  slider: z.object({
    label: z.string(),
    unit: z.string().default(""),
    min: z.number(),
    max: z.number(),
    step: z.number().default(1),
    initial: z.number(),
    // Which cell/player moves with the slider
    target: z.enum(["temptation_both", "entry_cost", "defect_bonus"]),
  }),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2).max(4),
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
    options: z.array(z.string()).min(2).max(4),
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
    .min(2)
    .max(6),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()).min(2).max(4),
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

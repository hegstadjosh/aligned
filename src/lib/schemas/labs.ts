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
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()),
});

export const payoffMatrixLabSchema = z.object({
  type: z.literal("payoff_matrix"),
  title: z.string(),
  subtitle: z.string(),
  rowPlayer: z.string(),
  colPlayer: z.string(),
  rowStrategies: z.array(z.string()),
  colStrategies: z.array(z.string()),
  basePayoffs: z.array(z.array(z.array(z.number()))),
  slider: z.object({
    label: z.string(),
    unit: z.string(),
    min: z.number(),
    max: z.number(),
    step: z.number(),
    initial: z.number(),
    target: z.enum(["temptation_both", "entry_cost", "defect_bonus"]),
  }),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()),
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
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
  insightNotes: z.array(z.string()),
});

export const processStepperLabSchema = z.object({
  type: z.literal("process_stepper"),
  title: z.string(),
  subtitle: z.string(),
  stages: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      summary: z.string(),
      equationLatex: z.string().optional(),
      metrics: z.array(z.object({ name: z.string(), value: z.string(), delta: z.string().optional() })),
      citationRef: z.string().optional(),
    }),
  ),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
});

export const conceptMapLabSchema = z.object({
  type: z.literal("concept_map"),
  title: z.string(),
  subtitle: z.string(),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      category: z.enum(["core", "mechanism", "evidence", "implication"]),
      summary: z.string(),
      citationRef: z.string().optional(),
    }),
  ),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      relation: z.string(),
    }),
  ),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
});

export const comparisonMatrixLabSchema = z.object({
  type: z.literal("comparison_matrix"),
  title: z.string(),
  subtitle: z.string(),
  subjects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      roleOrEra: z.string(),
    }),
  ),
  dimensions: z.array(
    z.object({
      dimension: z.string(),
      cells: z.array(
        z.object({
          subjectId: z.string(),
          summary: z.string(),
          citationRef: z.string().optional(),
        }),
      ),
      keyContrast: z.string(),
    }),
  ),
  predictChallenge: z.object({
    prompt: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number().int(),
    explanation: z.string(),
  }),
});

export const interactiveLabSchema = z.discriminatedUnion("type", [
  conceptMapLabSchema,
  comparisonMatrixLabSchema,
  processStepperLabSchema,
  supplyDemandLabSchema,
  payoffMatrixLabSchema,
  functionExplorerLabSchema,
]);

export type InteractiveLabData = z.infer<typeof interactiveLabSchema>;
export type SupplyDemandLabData = z.infer<typeof supplyDemandLabSchema>;
export type PayoffMatrixLabData = z.infer<typeof payoffMatrixLabSchema>;
export type FunctionExplorerLabData = z.infer<typeof functionExplorerLabSchema>;
export type ProcessStepperLabData = z.infer<typeof processStepperLabSchema>;
export type ConceptMapLabData = z.infer<typeof conceptMapLabSchema>;
export type ComparisonMatrixLabData = z.infer<typeof comparisonMatrixLabSchema>;

export function getInteractiveVisualLabel(type: InteractiveLabData["type"]): string {
  switch (type) {
    case "concept_map":
      return "Concept Map";
    case "comparison_matrix":
      return "Comparison";
    case "process_stepper":
      return "Timeline & Steps";
    case "supply_demand_equilibrium":
      return "Interactive Graph";
    case "payoff_matrix":
      return "Strategy Matrix";
    case "function_explorer":
      return "Curve Explorer";
  }
}

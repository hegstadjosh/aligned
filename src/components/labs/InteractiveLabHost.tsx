"use client";

import type { InteractiveLabData } from "@/lib/schemas/labs";
import { SupplyDemandLab } from "./SupplyDemandLab";
import { PayoffMatrixLab } from "./PayoffMatrixLab";
import { FunctionExplorerLab } from "./FunctionExplorerLab";
import { ProcessStepperLab } from "./ProcessStepperLab";
import { ConceptMapLab } from "./ConceptMapLab";
import { ComparisonMatrixLab } from "./ComparisonMatrixLab";

export function InteractiveLabHost({
  lab,
  compact = false,
}: {
  lab: InteractiveLabData;
  compact?: boolean;
}) {
  switch (lab.type) {
    case "concept_map":
      return <ConceptMapLab data={lab} compact={compact} />;
    case "comparison_matrix":
      return <ComparisonMatrixLab data={lab} compact={compact} />;
    case "process_stepper":
      return <ProcessStepperLab data={lab} compact={compact} />;
    case "supply_demand_equilibrium":
      return <SupplyDemandLab data={lab} compact={compact} />;
    case "payoff_matrix":
      return <PayoffMatrixLab data={lab} compact={compact} />;
    case "function_explorer":
      return <FunctionExplorerLab data={lab} compact={compact} />;
  }
}

"use client";

import type { InteractiveLabData } from "@/lib/schemas/labs";
import { SupplyDemandLab } from "./SupplyDemandLab";
import { PayoffMatrixLab } from "./PayoffMatrixLab";
import { FunctionExplorerLab } from "./FunctionExplorerLab";
import { ProcessStepperLab } from "./ProcessStepperLab";

export function InteractiveLabHost({
  lab,
  compact = false,
}: {
  lab: InteractiveLabData;
  compact?: boolean;
}) {
  switch (lab.type) {
    case "supply_demand_equilibrium":
      return <SupplyDemandLab data={lab} compact={compact} />;
    case "payoff_matrix":
      return <PayoffMatrixLab data={lab} compact={compact} />;
    case "function_explorer":
      return <FunctionExplorerLab data={lab} compact={compact} />;
    case "process_stepper":
      return <ProcessStepperLab data={lab} compact={compact} />;
  }
}

"use client";

import type { InteractiveLabData } from "@/lib/schemas/labs";
import { SupplyDemandLab } from "./SupplyDemandLab";
import { PayoffMatrixLab } from "./PayoffMatrixLab";
import { FunctionExplorerLab } from "./FunctionExplorerLab";
import { ProcessStepperLab } from "./ProcessStepperLab";

export function InteractiveLabHost({ lab }: { lab: InteractiveLabData }) {
  switch (lab.type) {
    case "supply_demand_equilibrium":
      return <SupplyDemandLab data={lab} />;
    case "payoff_matrix":
      return <PayoffMatrixLab data={lab} />;
    case "function_explorer":
      return <FunctionExplorerLab data={lab} />;
    case "process_stepper":
      return <ProcessStepperLab data={lab} />;
  }
}

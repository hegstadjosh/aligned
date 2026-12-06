"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Sparkles, XCircle } from "lucide-react";
import type { ProcessStepperLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

export function ProcessStepperLab({ data }: { data: ProcessStepperLabData }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const stage = data.stages[activeIdx] ?? data.stages[0]!;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="border-b border-white/10 px-5 py-3.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sky-400">
            Interactive Mechanism Stepper
          </p>
          <h3 className="text-base font-semibold tracking-tight text-white">{data.title}</h3>
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            {data.stages.map((st, idx) => (
              <div key={st.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`rounded-lg border px-3 py-2 font-mono text-xs transition ${
                    idx === activeIdx
                      ? "border-sky-400 bg-sky-400/15 font-semibold text-white"
                      : "border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white"
                  }`}
                >
                  {idx + 1}. {st.label}
                </button>
                {idx < data.stages.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-neutral-600" />}
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-white/10 bg-[#111622] p-5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-semibold text-white">{stage.label}</h4>
              {stage.citationRef && (
                <span className="font-mono text-[11px] text-neutral-400">{stage.citationRef}</span>
              )}
            </div>
            <MathMarkdown content={stage.summary} className="mt-2 text-sm text-neutral-300" />
            {stage.equationLatex && (
              <div className="mt-3 rounded border border-white/10 bg-black/30 px-4 py-2 text-sky-200">
                <MathMarkdown content={`$$${stage.equationLatex}$$`} />
              </div>
            )}
            {stage.metrics.length > 0 && (
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {stage.metrics.map((m, mi) => (
                  <div key={mi} className="rounded-lg border border-white/10 bg-black/25 px-3 py-2 font-mono">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-400">{m.name}</div>
                    <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">{m.value}</div>
                    {m.delta && <div className="text-[11px] text-emerald-400">{m.delta}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.03]">
        <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
          <Sparkles className="h-3.5 w-3.5" />
          Predict First (Mechanism Check)
        </div>
        <MathMarkdown content={data.predictChallenge.prompt} className="text-sm font-medium" />
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {data.predictChallenge.options.map((opt, idx) => {
            const picked = pickedOption === idx;
            const correct = idx === data.predictChallenge.correctIndex;
            const revealed = pickedOption !== null;
            return (
              <button
                key={idx}
                type="button"
                disabled={revealed}
                onClick={() => setPickedOption(idx)}
                className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                  !revealed
                    ? "border-current/15 hover:border-blue-600/60"
                    : correct
                      ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium"
                      : picked
                        ? "cursor-default border-rose-500 bg-rose-500/12"
                        : "cursor-default border-current/10 opacity-60"
                }`}
              >
                {revealed && correct && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                {revealed && picked && !correct && <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />}
                <MathMarkdown inline content={opt} />
              </button>
            );
          })}
        </div>
        {pickedOption !== null && (
          <div className="mt-3 border-t border-current/10 pt-3 text-xs leading-relaxed opacity-90">
            <MathMarkdown content={data.predictChallenge.explanation} />
          </div>
        )}
      </div>
    </div>
  );
}

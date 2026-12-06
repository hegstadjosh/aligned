"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import type { ProcessStepperLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export function ProcessStepperLab({
  data,
  compact = false,
}: {
  data: ProcessStepperLabData;
  compact?: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const stage = data.stages[activeIdx] ?? data.stages[0]!;

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3 sm:px-5">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
        <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
          {data.title}
        </h3>
      </div>

      <div className={compact ? "p-4" : "p-5"} data-no-tilt="true">
        <div className="flex flex-wrap items-center gap-2">
          {data.stages.map((st, idx) => (
            <div key={st.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`rounded-lg border px-3 py-2 font-mono text-xs transition ${
                  idx === activeIdx
                    ? "border-[#E04F26]/70 bg-[#E04F26]/20 font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                    : "border-white/10 bg-white/[0.04] text-slate-400 hover:text-white"
                }`}
              >
                {idx + 1}. {st.label}
              </button>
              {idx < data.stages.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-slate-600" />}
            </div>
          ))}
        </div>

        <div className="alnd-readout-cell mt-4 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-base font-semibold text-white">{stage.label}</h4>
            {stage.citationRef && (
              <span className="font-mono text-[11px] text-slate-400">{stage.citationRef}</span>
            )}
          </div>
          <MathMarkdown content={stage.summary} className="mt-2 text-sm leading-relaxed text-slate-300" />
          {stage.equationLatex && (
            <div className="mt-3 rounded-lg border border-white/10 bg-black/35 px-4 py-2 text-sky-200">
              <MathMarkdown content={`$$${stage.equationLatex}$$`} />
            </div>
          )}
          {stage.metrics.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {stage.metrics.map((m, mi) => (
                <div key={mi} className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono">
                  <div className="text-[10px] text-slate-400">{m.name}</div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">{m.value}</div>
                  {m.delta && <div className="text-[11px] text-emerald-400">{m.delta}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (compact) return well;

  return (
    <div className="space-y-6">
      <div className="alnd-chassis">{well}</div>

      <div className="alnd-plate rounded-2xl p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-semibold text-[#0E131B] dark:text-white">
            Test your mechanism intuition
          </h4>
          <span className="font-mono text-[11px] text-[#E04F26]">Quick check</span>
        </div>
        <MathMarkdown content={data.predictChallenge.prompt} className="text-sm leading-relaxed text-[#0E131B] dark:text-slate-200" />
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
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
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                  !revealed
                    ? "alnd-keycap-secondary cursor-pointer"
                    : correct
                      ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium text-emerald-950 dark:text-emerald-200"
                      : picked
                        ? "cursor-default border-rose-500 bg-rose-500/12 text-rose-950 dark:text-rose-200"
                        : "cursor-default border-current/10 opacity-55"
                }`}
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/15 bg-black/[0.04] font-mono text-[10px] font-semibold dark:bg-white/10">
                  {revealed && correct ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : revealed && picked && !correct ? (
                    <XCircle className="h-3.5 w-3.5 text-rose-500" />
                  ) : (
                    LETTERS[idx] ?? idx + 1
                  )}
                </span>
                <span className="leading-snug">
                  <MathMarkdown inline content={opt} />
                </span>
              </button>
            );
          })}
        </div>
        {pickedOption !== null && (
          <div className="mt-4 border-t border-current/10 pt-3.5 text-xs leading-relaxed text-[#4A5565] dark:text-slate-300">
            <MathMarkdown content={data.predictChallenge.explanation} />
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import type { ComparisonMatrixLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export function ComparisonMatrixLab({
  data,
  compact = false,
}: {
  data: ComparisonMatrixLabData;
  compact?: boolean;
}) {
  const [activeDimIdx, setActiveDimIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const activeDim = data.dimensions[activeDimIdx] ?? data.dimensions[0];

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#E04F26] shadow-[0_0_8px_#E04F26]" />
          <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
            {data.title}
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {data.subjects.length} perspectives / {data.dimensions.length} angles
        </span>
      </div>

      <div className={compact ? "p-3.5" : "p-5"} data-no-tilt="true">
        {/* Dimension Selector Pills */}
        <div className="flex flex-wrap gap-1.5">
          {data.dimensions.map((dim, idx) => {
            const active = idx === activeDimIdx;
            return (
              <button
                key={dim.dimension}
                type="button"
                onClick={() => setActiveDimIdx(idx)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#E04F26]/70 bg-[#E04F26]/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                }`}
              >
                {idx + 1}. {dim.dimension}
              </button>
            );
          })}
        </div>

        {/* Side-by-Side Comparison Cards for Active Dimension */}
        {activeDim && (
          <div className="mt-4 space-y-3.5">
            <div
              className={`grid gap-3 ${
                data.subjects.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              {data.subjects.map((subj, sIdx) => {
                const cell = activeDim.cells.find((c) => c.subjectId === subj.id);
                const accents = [
                  "border-sky-400/35 text-sky-300",
                  "border-[#E04F26]/40 text-[#FFB49C]",
                  "border-emerald-400/35 text-emerald-300",
                  "border-amber-400/35 text-amber-300",
                ];
                const accent = accents[sIdx % accents.length]!;
                return (
                  <div
                    key={subj.id}
                    className={`alnd-readout-cell flex flex-col justify-between rounded-xl border p-3.5 ${accent.split(" ")[0]}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className={`font-display text-sm font-bold ${accent.split(" ")[1]}`}>
                            {subj.name}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {subj.roleOrEra}
                          </div>
                        </div>
                        {cell?.citationRef && (
                          <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                            {cell.citationRef}
                          </span>
                        )}
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                        {cell?.summary ?? "Not directly addressed on this dimension."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Key Contrast Synthesis Callout */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Key Contrast:{" "}
                </span>
                <span className="leading-relaxed">{activeDim.keyContrast}</span>
              </div>
            </div>
          </div>
        )}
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
            Compare &amp; apply
          </h4>
          <span className="font-mono text-[11px] text-[#E04F26]">Quick check</span>
        </div>
        <MathMarkdown
          content={data.predictChallenge.prompt}
          className="text-sm leading-relaxed text-[#0E131B] dark:text-slate-200"
        />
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

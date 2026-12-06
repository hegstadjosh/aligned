"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { PayoffMatrixLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export function PayoffMatrixLab({
  data,
  compact = false,
}: {
  data: PayoffMatrixLabData;
  compact?: boolean;
}) {
  const rowStrats: [string, string] = [
    data.rowStrategies?.[0] ?? "Strategy A",
    data.rowStrategies?.[1] ?? "Strategy B",
  ];
  const colStrats: [string, string] = [
    data.colStrategies?.[0] ?? "Strategy A",
    data.colStrategies?.[1] ?? "Strategy B",
  ];

  const [param, setParam] = useState(data.slider.initial);
  const [showBestResponses, setShowBestResponses] = useState(true);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const delta = param - data.slider.initial;

  const matrix = useMemo(() => {
    const cell = (r: number, c: number): [number, number] => [
      data.basePayoffs[r]?.[c]?.[0] ?? 0,
      data.basePayoffs[r]?.[c]?.[1] ?? 0,
    ];
    const m: [[number, number], [number, number]][] = [
      [cell(0, 0), cell(0, 1)],
      [cell(1, 0), cell(1, 1)],
    ];

    if (data.slider.target === "temptation_both") {
      m[1]![0]![0] += delta;
      m[0]![1]![1] += delta;
    } else if (data.slider.target === "entry_cost") {
      m[0]![0]![0] -= delta;
      m[0]![1]![0] -= delta;
    } else {
      m[1]![0]![0] += delta;
    }
    return m;
  }, [data.basePayoffs, data.slider.target, delta]);

  const analysis = useMemo(() => {
    const r00 = matrix[0]![0]![0];
    const c00 = matrix[0]![0]![1];
    const r01 = matrix[0]![1]![0];
    const c01 = matrix[0]![1]![1];
    const r10 = matrix[1]![0]![0];
    const c10 = matrix[1]![0]![1];
    const r11 = matrix[1]![1]![0];
    const c11 = matrix[1]![1]![1];

    const rowBR: [[boolean, boolean], [boolean, boolean]] = [
      [r00 >= r10, r01 >= r11],
      [r10 >= r00, r11 >= r01],
    ];
    const colBR: [[boolean, boolean], [boolean, boolean]] = [
      [c00 >= c01, c01 >= c00],
      [c10 >= c11, c11 >= c10],
    ];

    const pureNash: Array<{ r: number; c: number; label: string }> = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        if (rowBR[r]![c] && colBR[r]![c]) {
          pureNash.push({ r, c, label: `(${rowStrats[r]}, ${colStrats[c]})` });
        }
      }
    }

    const denomQ = r00 - r01 - r10 + r11;
    const denomP = c00 - c10 - c01 + c11;
    const qStar = Math.abs(denomQ) > 1e-6 ? (r11 - r01) / denomQ : null;
    const pStar = Math.abs(denomP) > 1e-6 ? (c11 - c10) / denomP : null;
    const hasInteriorMixed =
      pStar !== null && qStar !== null && pStar > 0.01 && pStar < 0.99 && qStar > 0.01 && qStar < 0.99;

    return { rowBR, colBR, pureNash, pStar, qStar, hasInteriorMixed };
  }, [matrix, rowStrats[0], rowStrats[1], colStrats[0], colStrats[1]]);

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
          <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
            {data.title}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBestResponses((v) => !v)}
            className={`h-8 rounded-lg border px-2.5 font-mono text-[11px] transition ${
              showBestResponses
                ? "border-[#E04F26]/60 bg-[#E04F26]/20 text-[#FFD0C2]"
                : "border-white/12 bg-white/[0.05] text-slate-400 hover:text-white"
            }`}
          >
            Best responses {showBestResponses ? "on" : "off"}
          </button>
          <button
            type="button"
            onClick={() => setParam(data.slider.initial)}
            aria-label="Reset payoff slider"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 font-mono text-[11px] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition hover:bg-white/12 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className={compact ? "grid gap-0 md:grid-cols-[1.2fr_0.95fr]" : "grid gap-0 lg:grid-cols-[1.25fr_0.95fr]"}>
        <div className="border-b border-white/10 p-4 sm:p-5 md:border-r md:border-b-0">
          <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span>
              Row: <strong className="text-sky-400">{data.rowPlayer}</strong>
            </span>
            <span>
              Column: <strong className="text-emerald-400">{data.colPlayer}</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-sm">
              <thead>
                <tr>
                  <th className="w-24 border border-white/10 bg-white/[0.03] p-2.5 text-left text-[11px] text-slate-400">
                    Move
                  </th>
                  {colStrats.map((cs, ci) => (
                    <th
                      key={ci}
                      className="border border-white/10 bg-emerald-500/10 p-2.5 text-center text-xs font-semibold text-emerald-300"
                    >
                      {cs}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowStrats.map((rs, ri) => (
                  <tr key={ri}>
                    <th className="border border-white/10 bg-sky-500/10 p-3 text-left text-xs font-semibold text-sky-300">
                      {rs}
                    </th>
                    {[0, 1].map((ci) => {
                      const [rp, cp] = matrix[ri]![ci]!;
                      const isNash = analysis.rowBR[ri]![ci] && analysis.colBR[ri]![ci];
                      return (
                        <td
                          key={ci}
                          className={`border border-white/10 p-4 text-center transition sm:p-5 ${
                            isNash && showBestResponses
                              ? "bg-[#E04F26]/18 shadow-[inset_0_0_0_1.5px_rgba(224,79,38,0.72)]"
                              : "bg-[#0F1521]"
                          }`}
                        >
                          <div className="flex items-center justify-center text-lg font-semibold tabular-nums">
                            <span
                              className={
                                showBestResponses && analysis.rowBR[ri]![ci]
                                  ? "text-sky-300 underline decoration-sky-400 decoration-2 underline-offset-4"
                                  : "text-sky-200/70"
                              }
                            >
                              {rp}
                            </span>
                            <span className="mr-2 text-slate-500">,</span>
                            <span
                              className={
                                showBestResponses && analysis.colBR[ri]![ci]
                                  ? "text-emerald-300 underline decoration-emerald-400 decoration-2 underline-offset-4"
                                  : "text-emerald-200/70"
                              }
                            >
                              {cp}
                            </span>
                          </div>
                          {isNash && showBestResponses && (
                            <div className="mt-1.5 font-mono text-[10px] font-semibold text-[#FFB49C]">
                              Pure Nash
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`flex flex-col justify-between ${compact ? "p-4" : "p-5"}`} data-no-tilt="true">
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">{data.slider.label}</span>
                <span className="font-mono font-semibold tabular-nums text-[#F0734B]">
                  {param}
                  {data.slider.unit}
                </span>
              </div>
              <input
                type="range"
                min={data.slider.min}
                max={data.slider.max}
                step={data.slider.step}
                value={param}
                aria-label={data.slider.label}
                onChange={(e) => setParam(Number(e.target.value))}
                style={{ "--thumb-color": "#E04F26" } as React.CSSProperties}
                className="alnd-range"
              />
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Drag to shift payoffs and watch best responses and Nash equilibria flip in real time.
              </p>
            </div>

            <div className="alnd-readout-cell rounded-xl p-3.5 font-mono text-xs">
              <div className="text-[10px] text-slate-400">Pure-strategy Nash equilibria</div>
              <div className="mt-1 text-sm font-semibold text-[#FFB49C]">
                {analysis.pureNash.length > 0
                  ? analysis.pureNash.map((n) => n.label).join("  |  ")
                  : "None in pure strategies"}
              </div>
            </div>

            <div className="alnd-readout-cell rounded-xl p-3.5 font-mono text-xs">
              <div className="text-[10px] text-slate-400">Mixed-strategy indifference</div>
              <div className="mt-1 text-xs leading-relaxed tabular-nums text-slate-200">
                {analysis.hasInteriorMixed && analysis.pStar !== null && analysis.qStar !== null
                  ? `P(${rowStrats[0]}) = ${(analysis.pStar * 100).toFixed(1)}%  |  P(${colStrats[0]}) = ${(analysis.qStar * 100).toFixed(1)}%`
                  : "Dominant or corner best response eliminates interior mixing."}
              </div>
            </div>
          </div>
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
            Test your strategic intuition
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

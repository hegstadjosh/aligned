"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import type { PayoffMatrixLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

export function PayoffMatrixLab({ data }: { data: PayoffMatrixLabData }) {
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

    // Row best responses for each column
    const rowBR: [[boolean, boolean], [boolean, boolean]] = [
      [r00 >= r10, r01 >= r11],
      [r10 >= r00, r11 >= r01],
    ];
    // Col best responses for each row
    const colBR: [[boolean, boolean], [boolean, boolean]] = [
      [c00 >= c01, c01 >= c00],
      [c10 >= c11, c11 >= c10],
    ];

    const pureNash: Array<{ r: number; c: number; label: string }> = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        if (rowBR[r]![c] && colBR[r]![c]) {
          pureNash.push({
            r,
            c,
            label: `(${rowStrats[r]}, ${colStrats[c]})`,
          });
        }
      }
    }

    // Mixed equilibrium: p = Prob(Row plays strat 0), q = Prob(Col plays strat 0)
    const denomQ = r00 - r01 - r10 + r11;
    const denomP = c00 - c10 - c01 + c11;
    const qStar = Math.abs(denomQ) > 1e-6 ? (r11 - r01) / denomQ : null;
    const pStar = Math.abs(denomP) > 1e-6 ? (c11 - c10) / denomP : null;
    const hasInteriorMixed =
      pStar !== null && qStar !== null && pStar > 0.01 && pStar < 0.99 && qStar > 0.01 && qStar < 0.99;

    return { rowBR, colBR, pureNash, pStar, qStar, hasInteriorMixed };
  }, [matrix, rowStrats[0], rowStrats[1], colStrats[0], colStrats[1]]);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_-16px_rgba(0,0,0,0.65)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-emerald-400">
              Interactive Normal-Form Game Lab
            </p>
            <h3 className="text-base font-semibold tracking-tight text-white">{data.title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBestResponses((v) => !v)}
              className={`h-10 rounded-lg border px-3 font-mono text-xs transition sm:h-8 ${
                showBestResponses
                  ? "border-sky-400/50 bg-sky-400/15 text-sky-200"
                  : "border-white/12 bg-white/5 text-neutral-400"
              }`}
            >
              Best Responses: {showBestResponses ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setParam(data.slider.initial)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 font-mono text-xs text-neutral-300 hover:bg-white/10 sm:h-8"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1.25fr_0.95fr]">
          <div className="border-b border-white/10 p-5 lg:border-r lg:border-b-0">
            <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-neutral-400">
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
                    <th className="w-28 border border-white/10 bg-white/[0.03] p-2.5 text-left text-[11px] text-neutral-400">
                      Strategy
                    </th>
                    {colStrats.map((cs, ci) => (
                      <th
                        key={ci}
                        className="border border-white/10 bg-emerald-500/8 p-2.5 text-center text-xs font-semibold text-emerald-300"
                      >
                        {cs}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rowStrats.map((rs, ri) => (
                    <tr key={ri}>
                      <th className="border border-white/10 bg-sky-500/8 p-3 text-left text-xs font-semibold text-sky-300">
                        {rs}
                      </th>
                      {[0, 1].map((ci) => {
                        const [rp, cp] = matrix[ri]![ci]!;
                        const isNash = analysis.rowBR[ri]![ci] && analysis.colBR[ri]![ci];
                        return (
                          <td
                            key={ci}
                            className={`border border-white/10 p-5 text-center transition ${
                              isNash && showBestResponses
                                ? "bg-amber-400/12 ring-1 ring-inset ring-amber-400/50"
                                : "bg-[#101520]"
                            }`}
                          >
                            <div className="flex items-center justify-center gap-2 text-lg font-semibold tabular-nums">
                              <span
                                className={
                                  showBestResponses && analysis.rowBR[ri]![ci]
                                    ? "text-sky-300 underline decoration-sky-400 decoration-2 underline-offset-4"
                                    : "text-sky-200/75"
                                }
                              >
                                {rp}
                              </span>
                              <span className="text-neutral-600">,</span>
                              <span
                                className={
                                  showBestResponses && analysis.colBR[ri]![ci]
                                    ? "text-emerald-300 underline decoration-emerald-400 decoration-2 underline-offset-4"
                                    : "text-emerald-200/75"
                                }
                              >
                                {cp}
                              </span>
                            </div>
                            {isNash && showBestResponses && (
                              <div className="mt-1.5 text-[10px] uppercase tracking-[0.14em] text-amber-300">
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

          <div className="flex flex-col justify-between p-5">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-neutral-300">{data.slider.label}</span>
                  <span className="tabular-nums font-semibold text-amber-400">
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
                  onChange={(e) => setParam(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-amber-400"
                />
                <p className="mt-1.5 text-xs text-neutral-400">
                  Drag to shift payoffs and watch best responses and Nash equilibria flip in real time.
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#111622] p-3.5 font-mono text-xs">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Pure-Strategy Nash Equilibria
                </div>
                <div className="mt-1.5 text-sm font-semibold text-amber-300">
                  {analysis.pureNash.length > 0
                    ? analysis.pureNash.map((n) => n.label).join("  |  ")
                    : "None in pure strategies"}
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#111622] p-3.5 font-mono text-xs">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Mixed-Strategy Indifference
                </div>
                <div className="mt-1.5 text-xs text-neutral-200 tabular-nums">
                  {analysis.hasInteriorMixed && analysis.pStar !== null && analysis.qStar !== null
                    ? `P(${rowStrats[0]}) = ${(analysis.pStar * 100).toFixed(1)}%  |  P(${colStrats[0]}) = ${(analysis.qStar * 100).toFixed(1)}%`
                    : "Dominant or corner best response eliminates interior mixing."}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Predict-First Challenge */}
      <div className="rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.03]">
        <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
          <Sparkles className="h-3.5 w-3.5" />
          Predict First (Strategic Check)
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
                {revealed && correct && (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                )}
                {revealed && picked && !correct && (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                )}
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

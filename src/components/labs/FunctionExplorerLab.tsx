"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Play, RotateCcw, XCircle } from "lucide-react";
import type { FunctionExplorerLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export function FunctionExplorerLab({
  data,
  compact = false,
}: {
  data: FunctionExplorerLabData;
  compact?: boolean;
}) {
  const xMin = Number.isFinite(data.xMin) ? data.xMin : -4;
  const xMax = Number.isFinite(data.xMax) && data.xMax > xMin + 0.5 ? data.xMax : xMin + 8;
  const [a, setA] = useState(Number.isFinite(data.initialA) ? data.initialA : 1);
  const [b, setB] = useState(Number.isFinite(data.initialB) ? data.initialB : 1);
  const [probeX, setProbeX] = useState(
    Number.isFinite(data.initialProbeX)
      ? Math.max(xMin + 0.2, Math.min(xMax - 0.2, data.initialProbeX))
      : (xMin + xMax) / 2,
  );
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const evalFn = (x: number): number => {
    if (data.preset === "cobb_douglas_isoquant") {
      const safeX = Math.max(0.25, x);
      const alpha = Math.max(0.15, Math.min(0.85, a));
      return Math.pow(b / Math.pow(safeX, alpha), 1 / (1 - alpha));
    }
    if (data.preset === "logistic_growth") {
      return b / (1 + Math.exp(-a * x));
    }
    return a * Math.pow(x - b, 2) + 0.35;
  };

  const evalDeriv = (x: number): number => {
    const h = 0.001;
    return (evalFn(x + h) - evalFn(x - h)) / (2 * h);
  };

  const plot = useMemo(() => {
    const steps = 120;
    const pts: Array<{ x: number; y: number }> = [];
    let yMin = Infinity;
    let yMax = -Infinity;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = evalFn(x);
      if (Number.isFinite(y)) {
        const clampedY = Math.min(25, Math.max(-5, y));
        pts.push({ x, y: clampedY });
        if (clampedY < yMin) yMin = clampedY;
        if (clampedY > yMax) yMax = clampedY;
      }
    }
    const padY = Math.max(1, (yMax - yMin) * 0.15);
    const minY = Math.min(0, yMin - padY * 0.3);
    const maxY = yMax + padY;
    const probeY = evalFn(probeX);
    const slope = evalDeriv(probeX);
    return { pts, minY, maxY, probeY, slope };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b, probeX, xMin, xMax, data.preset]);

  const W = 540;
  const H = compact ? 310 : 340;
  const padL = 50;
  const padR = 24;
  const padT = 20;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const sx = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = (y: number) => padT + plotH - ((y - plot.minY) / Math.max(0.01, plot.maxY - plot.minY)) * plotH;

  const pathD = plot.pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`)
    .join(" ");

  const tangentSpan = (xMax - xMin) * 0.22;
  const tx1 = probeX - tangentSpan;
  const tx2 = probeX + tangentSpan;
  const ty1 = plot.probeY + plot.slope * (tx1 - probeX);
  const ty2 = plot.probeY + plot.slope * (tx2 - probeX);

  const takeGradientStep = () => {
    const lr = 0.22;
    const nextX = Math.max(xMin + 0.1, Math.min(xMax - 0.1, probeX - lr * plot.slope));
    setProbeX(Number(nextX.toFixed(2)));
  };

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#E04F26] shadow-[0_0_8px_#E04F26]" />
          <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
            {data.title}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {data.preset === "quadratic_loss" && (
            <button
              type="button"
              onClick={takeGradientStep}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/18 px-2.5 font-mono text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/28"
            >
              <Play className="h-3 w-3" />
              Step gradient
            </button>
          )}
          <button
            type="button"
            aria-label="Reset function parameters"
            onClick={() => {
              setA(Number.isFinite(data.initialA) ? data.initialA : 1);
              setB(Number.isFinite(data.initialB) ? data.initialB : 1);
              setProbeX(
                Number.isFinite(data.initialProbeX)
                  ? Math.max(xMin + 0.2, Math.min(xMax - 0.2, data.initialProbeX))
                  : (xMin + xMax) / 2,
              );
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 font-mono text-[11px] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition hover:bg-white/12 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className={compact ? "grid gap-0 md:grid-cols-[1.22fr_0.92fr]" : "grid gap-0 lg:grid-cols-[1.32fr_0.95fr]"}>
        <div className="border-b border-white/10 p-3.5 sm:p-4 md:border-r md:border-b-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={data.title}>
            {[0.25, 0.5, 0.75, 1].map((t) => {
              const gy = padT + (1 - t) * plotH;
              const val = plot.minY + t * (plot.maxY - plot.minY);
              return (
                <g key={t}>
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="rgba(148,163,184,0.1)" />
                  <text x={padL - 8} y={gy + 3} fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="end">
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(226,232,240,0.32)" strokeWidth="1.5" />
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="rgba(226,232,240,0.32)" strokeWidth="1.5" />

            <path d={pathD} fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="7" strokeLinecap="round" />
            <path d={pathD} fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />

            <line
              x1={sx(tx1)}
              y1={sy(ty1)}
              x2={sx(tx2)}
              y2={sy(ty2)}
              stroke="#F59E0B"
              strokeWidth="2.1"
              strokeDasharray="6 4"
            />

            <line
              x1={sx(probeX)}
              y1={sy(plot.probeY)}
              x2={sx(probeX)}
              y2={padT + plotH}
              stroke="rgba(224,79,38,0.4)"
              strokeDasharray="3 3"
            />
            <circle cx={sx(probeX)} cy={sy(plot.probeY)} r="10" fill="rgba(224,79,38,0.28)" />
            <circle cx={sx(probeX)} cy={sy(plot.probeY)} r="5.5" fill="#E04F26" stroke="#0B0F16" strokeWidth="2" />

            <text x={padL + plotW / 2} y={H - 5} fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
              {data.xLabel}
            </text>
            <text
              x={14}
              y={padT + plotH / 2}
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="monospace"
              textAnchor="middle"
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              {data.yLabel}
            </text>
          </svg>
        </div>

        <div className={`flex flex-col justify-between ${compact ? "p-4" : "p-5"}`} data-no-tilt="true">
          <div className="space-y-3.5">
            <div className="alnd-readout-cell rounded-xl px-3.5 py-2 text-xs text-slate-200">
              <MathMarkdown content={`$$${data.formulaLatex}$$`} />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-300">Probe x</span>
                <span className="font-mono font-semibold tabular-nums text-[#F0734B]">{probeX.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={xMin + 0.2}
                max={xMax - 0.2}
                step={0.1}
                value={probeX}
                aria-label="Probe x"
                onChange={(e) => setProbeX(Number(e.target.value))}
                style={{ "--thumb-color": "#E04F26" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-300">{data.aLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-sky-400">{a.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={data.aMin}
                max={data.aMax}
                step={0.05}
                value={a}
                aria-label={data.aLabel}
                onChange={(e) => setA(Number(e.target.value))}
                style={{ "--thumb-color": "#38BDF8" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-300">{data.bLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-emerald-400">{b.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={data.bMin}
                max={data.bMax}
                step={0.1}
                value={b}
                aria-label={data.bLabel}
                onChange={(e) => setB(Number(e.target.value))}
                style={{ "--thumb-color": "#2DD4A0" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs">
            <div className="alnd-readout-cell rounded-lg px-3 py-2">
              <div className="text-[10px] text-slate-400">Value f(x)</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">
                {plot.probeY.toFixed(2)}
              </div>
            </div>
            <div className="alnd-readout-cell rounded-lg px-3 py-2">
              <div className="text-[10px] text-slate-400">Slope f&apos;(x)</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#F59E0B]">
                {plot.slope >= 0 ? `+${plot.slope.toFixed(2)}` : plot.slope.toFixed(2)}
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
            Test your calculus intuition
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

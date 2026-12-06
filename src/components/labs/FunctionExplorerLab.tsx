"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Play, RotateCcw, Sparkles, XCircle } from "lucide-react";
import type { FunctionExplorerLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

export function FunctionExplorerLab({ data }: { data: FunctionExplorerLabData }) {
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
    // quadratic_loss: L(w) = a * (w - b)^2 + 0.4 * sin(2w) * 0.25 (smooth convex bowl)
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

  const W = 560;
  const H = 340;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 42;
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

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_-16px_rgba(0,0,0,0.65)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sky-400">
              Interactive Function & Gradient Lab
            </p>
            <h3 className="text-base font-semibold tracking-tight text-white">{data.title}</h3>
          </div>
          <div className="flex items-center gap-2">
            {data.preset === "quadratic_loss" && (
              <button
                type="button"
                onClick={takeGradientStep}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 font-mono text-xs text-emerald-300 transition hover:bg-emerald-500/25 sm:h-8"
              >
                <Play className="h-3 w-3" />
                Step Gradient
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setA(Number.isFinite(data.initialA) ? data.initialA : 1);
                setB(Number.isFinite(data.initialB) ? data.initialB : 1);
                setProbeX(
                  Number.isFinite(data.initialProbeX)
                    ? Math.max(xMin + 0.2, Math.min(xMax - 0.2, data.initialProbeX))
                    : (xMin + xMax) / 2,
                );
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 font-mono text-xs text-neutral-300 hover:bg-white/10 sm:h-8"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1.35fr_0.95fr]">
          <div className="border-b border-white/10 p-4 lg:border-r lg:border-b-0">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none">
              {[0.25, 0.5, 0.75, 1].map((t) => {
                const gy = padT + (1 - t) * plotH;
                const val = plot.minY + t * (plot.maxY - plot.minY);
                return (
                  <g key={t}>
                    <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="rgba(255,255,255,0.06)" />
                    <text x={padL - 8} y={gy + 3} fill="#71717a" fontSize="10" fontFamily="monospace" textAnchor="end">
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
              <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

              <path d={pathD} fill="none" stroke="#38BDF8" strokeWidth="2.5" />

              {/* Tangent line */}
              <line
                x1={sx(tx1)}
                y1={sy(ty1)}
                x2={sx(tx2)}
                y2={sy(ty2)}
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="6 4"
              />

              {/* Probe point */}
              <line
                x1={sx(probeX)}
                y1={sy(plot.probeY)}
                x2={sx(probeX)}
                y2={padT + plotH}
                stroke="rgba(245,158,11,0.35)"
                strokeDasharray="3 3"
              />
              <circle cx={sx(probeX)} cy={sy(plot.probeY)} r="6" fill="#F59E0B" stroke="#0B0E14" strokeWidth="2" />

              <text x={padL + plotW / 2} y={H - 6} fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">
                {data.xLabel}
              </text>
              <text
                x={14}
                y={padT + plotH / 2}
                fill="#a1a1aa"
                fontSize="11"
                fontFamily="monospace"
                textAnchor="middle"
                transform={`rotate(-90 14 ${padT + plotH / 2})`}
              >
                {data.yLabel}
              </text>
            </svg>
          </div>

          <div className="flex flex-col justify-between p-5">
            <div className="space-y-4">
              <div className="rounded-lg border border-white/10 bg-[#111622] px-3.5 py-2.5 text-xs text-neutral-200">
                <MathMarkdown content={`$$${data.formulaLatex}$$`} />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-mono text-xs">
                  <span className="text-neutral-300">Probe x</span>
                  <span className="tabular-nums font-semibold text-amber-400">{probeX.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={xMin + 0.2}
                  max={xMax - 0.2}
                  step={0.1}
                  value={probeX}
                  onChange={(e) => setProbeX(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-amber-400"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-mono text-xs">
                  <span className="text-neutral-300">{data.aLabel}</span>
                  <span className="tabular-nums font-semibold text-sky-400">{a.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={data.aMin}
                  max={data.aMax}
                  step={0.05}
                  value={a}
                  onChange={(e) => setA(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-400"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-mono text-xs">
                  <span className="text-neutral-300">{data.bLabel}</span>
                  <span className="tabular-nums font-semibold text-emerald-400">{b.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={data.bMin}
                  max={data.bMax}
                  step={0.1}
                  value={b}
                  onChange={(e) => setB(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-400"
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 font-mono text-xs">
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Value f(x)</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-white">
                  {plot.probeY.toFixed(2)}
                </div>
              </div>
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Slope f&apos;(x)</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-amber-300">
                  {plot.slope >= 0 ? `+${plot.slope.toFixed(2)}` : plot.slope.toFixed(2)}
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
          Predict First (Calculus Check)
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

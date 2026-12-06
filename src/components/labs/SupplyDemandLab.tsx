"use client";

import { useMemo, useState } from "react";
import { RotateCcw, CheckCircle2, XCircle, Sparkles } from "lucide-react";
import type { SupplyDemandLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

export function SupplyDemandLab({ data }: { data: SupplyDemandLabData }) {
  const [tax, setTax] = useState(data.initialTax);
  const [dShift, setDShift] = useState(data.initialDemandShift);
  const [sShift, setSShift] = useState(data.initialSupplyShift);
  const [capEnabled, setCapEnabled] = useState(data.initialPriceCap !== null);
  const [priceCap, setPriceCap] = useState(data.initialPriceCap ?? 45);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const a = Math.max(10, data.demandIntercept + dShift);
  const b = Math.max(0.05, Math.abs(data.demandSlope || 1));
  const c = Math.max(0, data.supplyIntercept + sShift);
  const d = Math.max(0.05, Math.abs(data.supplySlope || 0.5));

  const metrics = useMemo(() => {
    const qFree = Math.max(0, (a - c) / (b + d));
    const pFree = a - b * qFree;

    // With per-unit tax t: P_buyer - P_seller = t => a - bQ - (c + dQ) = t => Q = (a - c - t)/(b + d)
    let qActual = Math.max(0, (a - c - tax) / (b + d));
    let pBuyer = a - b * qActual;
    let pSeller = c + d * qActual;
    let bindingCap = false;

    if (capEnabled && priceCap < pBuyer) {
      bindingCap = true;
      // Under binding price ceiling P_cap (with tax=0 or seller receives P_cap - tax)
      const qSupplied = Math.max(0, (priceCap - tax - c) / d);
      const qDemanded = Math.max(0, (a - priceCap) / b);
      qActual = Math.min(qSupplied, qDemanded);
      pBuyer = priceCap;
      pSeller = Math.max(0, priceCap - tax);
    }

    const csExact = bindingCap
      ? 0.5 * ((a - pBuyer) + (a - b * qActual - pBuyer)) * qActual
      : 0.5 * Math.max(0, a - pBuyer) * qActual;
    const ps = 0.5 * Math.max(0, pSeller - c) * qActual;
    const taxRev = tax * qActual;
    const wFree = 0.5 * Math.max(0, a - c) * qFree;
    const dwl = Math.max(0, wFree - (csExact + ps + taxRev));

    const buyerBurdenShare =
      tax > 0 && !bindingCap ? Math.round(((pBuyer - pFree) / tax) * 100) : null;

    return {
      qFree,
      pFree,
      qActual,
      pBuyer,
      pSeller,
      cs: csExact,
      ps,
      taxRev,
      dwl,
      bindingCap,
      buyerBurdenShare,
      qDemandAtCap: capEnabled ? Math.max(0, (a - priceCap) / b) : qActual,
    };
  }, [a, b, c, d, tax, capEnabled, priceCap]);

  // SVG coordinate projection
  const W = 560;
  const H = 360;
  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxQ = Math.max(60, Math.ceil((data.demandIntercept + 40) / data.demandSlope / 10) * 10);
  const maxP = Math.max(100, Math.ceil((data.demandIntercept + 45) / 20) * 20);

  const sx = (q: number) => padL + (Math.max(0, Math.min(maxQ, q)) / maxQ) * plotW;
  const sy = (p: number) => padT + plotH - (Math.max(0, Math.min(maxP, p)) / maxP) * plotH;

  const demandEndQ = Math.min(maxQ, Math.max(0, a / b));
  const demandEndP = Math.max(0, a - b * demandEndQ);
  const supplyEndQ = Math.min(maxQ, Math.max(0, (maxP - c) / d));
  const supplyEndP = c + d * supplyEndQ;
  const supplyTaxEndQ = Math.min(maxQ, Math.max(0, (maxP - (c + tax)) / d));
  const supplyTaxEndP = c + tax + d * supplyTaxEndQ;

  const reset = () => {
    setTax(data.initialTax);
    setDShift(data.initialDemandShift);
    setSShift(data.initialSupplyShift);
    setCapEnabled(data.initialPriceCap !== null);
    setPriceCap(data.initialPriceCap ?? 45);
  };

  return (
    <div className="space-y-5">
      {/* Recessed Obsidian Quantitative Instrument Well */}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_-16px_rgba(0,0,0,0.65)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sky-400">
              Interactive Equilibrium Lab
            </p>
            <h3 className="text-base font-semibold tracking-tight text-white">{data.title}</h3>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 font-mono text-xs text-neutral-300 transition hover:bg-white/10 hover:text-white sm:h-8"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1.35fr_0.95fr]">
          {/* SVG Coordinate Plane */}
          <div className="border-b border-white/10 p-4 lg:border-r lg:border-b-0">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label={data.title}
            >
              {/* Grid lines */}
              {[0.2, 0.4, 0.6, 0.8, 1].map((t) => {
                const gx = padL + t * plotW;
                const gy = padT + (1 - t) * plotH;
                return (
                  <g key={t}>
                    <line x1={gx} y1={padT} x2={gx} y2={padT + plotH} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                    <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                    <text x={gx} y={H - 22} fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">
                      {Math.round(t * maxQ)}
                    </text>
                    <text x={padL - 8} y={gy + 3} fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="end">
                      ${Math.round(t * maxP)}
                    </text>
                  </g>
                );
              })}

              {/* Consumer Surplus polygon */}
              {metrics.qActual > 0 && (
                <polygon
                  points={`${sx(0)},${sy(a)} ${sx(metrics.qActual)},${sy(a - b * metrics.qActual)} ${sx(metrics.qActual)},${sy(metrics.pBuyer)} ${sx(0)},${sy(metrics.pBuyer)}`}
                  fill="rgba(56,189,248,0.16)"
                />
              )}

              {/* Producer Surplus polygon */}
              {metrics.qActual > 0 && (
                <polygon
                  points={`${sx(0)},${sy(c)} ${sx(metrics.qActual)},${sy(metrics.pSeller)} ${sx(0)},${sy(metrics.pSeller)}`}
                  fill="rgba(52,211,153,0.16)"
                />
              )}

              {/* Tax Revenue rectangle */}
              {tax > 0 && metrics.qActual > 0 && (
                <rect
                  x={sx(0)}
                  y={sy(metrics.pBuyer)}
                  width={Math.max(0, sx(metrics.qActual) - sx(0))}
                  height={Math.max(0, sy(metrics.pSeller) - sy(metrics.pBuyer))}
                  fill="rgba(245,158,11,0.20)"
                />
              )}

              {/* Deadweight Loss triangle */}
              {metrics.dwl > 0.5 && metrics.qActual < metrics.qFree && (
                <polygon
                  points={`${sx(metrics.qActual)},${sy(a - b * metrics.qActual)} ${sx(metrics.qFree)},${sy(metrics.pFree)} ${sx(metrics.qActual)},${sy(c + d * metrics.qActual)}`}
                  fill="rgba(251,113,133,0.34)"
                  stroke="rgba(251,113,133,0.85)"
                  strokeWidth="1.25"
                />
              )}

              {/* Axes */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
              <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

              {/* Demand Curve */}
              <line
                x1={sx(0)}
                y1={sy(a)}
                x2={sx(demandEndQ)}
                y2={sy(demandEndP)}
                stroke="#38BDF8"
                strokeWidth="2.5"
              />
              <text x={sx(demandEndQ) - 6} y={sy(demandEndP) - 8} fill="#38BDF8" fontSize="11" fontFamily="monospace" fontWeight="600">
                D
              </text>

              {/* Base Supply Curve */}
              <line
                x1={sx(0)}
                y1={sy(c)}
                x2={sx(supplyEndQ)}
                y2={sy(supplyEndP)}
                stroke="#34D399"
                strokeWidth="2.5"
              />
              <text x={sx(supplyEndQ) - 18} y={sy(supplyEndP) + 14} fill="#34D399" fontSize="11" fontFamily="monospace" fontWeight="600">
                S
              </text>

              {/* Shifted Supply + Tax Curve */}
              {tax > 0 && (
                <>
                  <line
                    x1={sx(0)}
                    y1={sy(c + tax)}
                    x2={sx(supplyTaxEndQ)}
                    y2={sy(supplyTaxEndP)}
                    stroke="#F59E0B"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  <text
                    x={sx(supplyTaxEndQ) - 6}
                    y={sy(supplyTaxEndP) - 8}
                    fill="#F59E0B"
                    fontSize="11"
                    fontFamily="monospace"
                    fontWeight="600"
                    textAnchor="end"
                  >
                    S+t
                  </text>
                </>
              )}

              {/* Binding Price Ceiling line */}
              {capEnabled && (
                <>
                  <line
                    x1={padL}
                    y1={sy(priceCap)}
                    x2={padL + plotW}
                    y2={sy(priceCap)}
                    stroke="#FB7185"
                    strokeWidth="1.8"
                    strokeDasharray="5 4"
                  />
                  <text x={padL + plotW - 4} y={sy(priceCap) - 6} fill="#FB7185" fontSize="10" fontFamily="monospace" textAnchor="end">
                    Price Ceiling ${priceCap}
                  </text>
                </>
              )}

              {/* Equilibrium guide dashed lines & marker */}
              <line
                x1={sx(metrics.qActual)}
                y1={sy(metrics.pBuyer)}
                x2={sx(metrics.qActual)}
                y2={padT + plotH}
                stroke="rgba(255,255,255,0.3)"
                strokeDasharray="3 3"
              />
              <line
                x1={padL}
                y1={sy(metrics.pBuyer)}
                x2={sx(metrics.qActual)}
                y2={sy(metrics.pBuyer)}
                stroke="rgba(255,255,255,0.3)"
                strokeDasharray="3 3"
              />
              <circle cx={sx(metrics.qFree)} cy={sy(metrics.pFree)} r="4" fill="#94a3b8" opacity="0.65" />
              <circle cx={sx(metrics.qActual)} cy={sy(metrics.pBuyer)} r="6" fill="#38BDF8" stroke="#0B0E14" strokeWidth="2" />
              {tax > 0 && (
                <circle cx={sx(metrics.qActual)} cy={sy(metrics.pSeller)} r="5" fill="#34D399" stroke="#0B0E14" strokeWidth="2" />
              )}

              {/* Axis Titles */}
              <text x={padL + plotW / 2} y={H - 5} fill="#a1a1aa" fontSize="11" fontFamily="monospace" textAnchor="middle">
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

            {/* Legend */}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 font-mono text-[11px] text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-400/50" /> Consumer Surplus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400/50" /> Producer Surplus
              </span>
              {tax > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-400/55" /> Tax Revenue
                </span>
              )}
              {metrics.dwl > 0.5 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-400/65" /> Deadweight Loss
                </span>
              )}
            </div>
          </div>

          {/* Controls + Live Tabular Telemetry */}
          <div className="flex flex-col justify-between p-5">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-neutral-300">Per-Unit Excise Tax (t)</span>
                  <span className="tabular-nums font-semibold text-amber-400">${tax.toFixed(0)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={tax}
                  onChange={(e) => setTax(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-amber-400"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-neutral-300">Demand Shift (ΔD)</span>
                  <span className="tabular-nums font-semibold text-sky-400">
                    {dShift >= 0 ? `+${dShift}` : dShift}
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={2}
                  value={dShift}
                  onChange={(e) => setDShift(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-sky-400"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-neutral-300">Supply Cost Shift (ΔS)</span>
                  <span className="tabular-nums font-semibold text-emerald-400">
                    {sShift >= 0 ? `+${sShift}` : sShift}
                  </span>
                </div>
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={2}
                  value={sShift}
                  onChange={(e) => setSShift(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-400"
                />
              </div>

              <div className="border-t border-white/10 pt-3">
                <label className="flex min-h-[40px] cursor-pointer items-center justify-between py-1.5 font-mono text-xs text-neutral-300">
                  <span>Price Ceiling Cap</span>
                  <input
                    type="checkbox"
                    checked={capEnabled}
                    onChange={(e) => setCapEnabled(e.target.checked)}
                    className="h-4 w-4 accent-rose-400"
                  />
                </label>
                {capEnabled && (
                  <div className="mt-2">
                    <div className="mb-1 flex justify-between font-mono text-[11px] text-rose-300">
                      <span>Ceiling P_cap</span>
                      <span className="tabular-nums">${priceCap}</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={Math.round(maxP * 0.85)}
                      step={1}
                      value={priceCap}
                      onChange={(e) => setPriceCap(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-rose-400"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Tabular Live Telemetry Strip */}
            <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 font-mono text-xs">
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Quantity Q*</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-white">
                  {metrics.qActual.toFixed(1)}
                </div>
              </div>
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Buyer / Seller P
                </div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-sky-300">
                  ${metrics.pBuyer.toFixed(1)} / ${metrics.pSeller.toFixed(1)}
                </div>
              </div>
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">CS + PS</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-300">
                  ${metrics.cs.toFixed(0)} + ${metrics.ps.toFixed(0)}
                </div>
              </div>
              <div className="bg-[#111622] px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Tax Rev / DWL
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-rose-300">
                  ${metrics.taxRev.toFixed(0)} / ${metrics.dwl.toFixed(0)}
                </div>
              </div>
            </div>

            {metrics.buyerBurdenShare !== null && (
              <p className="mt-3 font-mono text-[11px] text-amber-300/90">
                Incidence split: buyers pay {metrics.buyerBurdenShare}% of the tax, sellers absorb{" "}
                {100 - metrics.buyerBurdenShare}%.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Predict-Before-Moving Active Cognitive Check */}
      <div className="rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.03]">
        <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
          <Sparkles className="h-3.5 w-3.5" />
          Predict First (Cognitive Check)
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

"use client";

import { useMemo, useState } from "react";
import { RotateCcw, CheckCircle2, XCircle } from "lucide-react";
import type { SupplyDemandLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export function SupplyDemandLab({
  data,
  compact = false,
}: {
  data: SupplyDemandLabData;
  compact?: boolean;
}) {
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

    let qActual = Math.max(0, (a - c - tax) / (b + d));
    let pBuyer = a - b * qActual;
    let pSeller = c + d * qActual;
    let bindingCap = false;

    if (capEnabled && priceCap < pBuyer) {
      bindingCap = true;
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
    };
  }, [a, b, c, d, tax, capEnabled, priceCap]);

  const W = 540;
  const H = compact ? 372 : 356;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 42;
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

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#2DD4A0] shadow-[0_0_8px_#2DD4A0]" />
          <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
            {data.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={reset}
          aria-label="Reset model parameters"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 font-mono text-[11px] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className={compact ? "grid gap-0 md:grid-cols-[1.18fr_0.96fr]" : "grid gap-0 lg:grid-cols-[1.32fr_0.95fr]"}>
        {/* Oscilloscope Coordinate Plane */}
        <div className="flex flex-col justify-between border-b border-white/10 p-3.5 sm:p-4 md:border-r md:border-b-0">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={data.title}
          >
            {/* Fine oscilloscope grid */}
            {[0.2, 0.4, 0.6, 0.8, 1].map((t) => {
              const gx = padL + t * plotW;
              const gy = padT + (1 - t) * plotH;
              return (
                <g key={t}>
                  <line x1={gx} y1={padT} x2={gx} y2={padT + plotH} stroke="rgba(148,163,184,0.1)" strokeWidth="1" />
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="rgba(148,163,184,0.1)" strokeWidth="1" />
                  <text x={gx} y={H - 20} fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
                    {Math.round(t * maxQ)}
                  </text>
                  <text x={padL - 8} y={gy + 3} fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="end">
                    ${Math.round(t * maxP)}
                  </text>
                </g>
              );
            })}

            {/* Consumer Surplus */}
            {metrics.qActual > 0 && (
              <polygon
                points={`${sx(0)},${sy(a)} ${sx(metrics.qActual)},${sy(a - b * metrics.qActual)} ${sx(metrics.qActual)},${sy(metrics.pBuyer)} ${sx(0)},${sy(metrics.pBuyer)}`}
                fill="rgba(56,189,248,0.18)"
              />
            )}

            {/* Producer Surplus */}
            {metrics.qActual > 0 && (
              <polygon
                points={`${sx(0)},${sy(c)} ${sx(metrics.qActual)},${sy(metrics.pSeller)} ${sx(0)},${sy(metrics.pSeller)}`}
                fill="rgba(45,212,160,0.18)"
              />
            )}

            {/* Tax Revenue Wedge */}
            {tax > 0 && metrics.qActual > 0 && (
              <rect
                x={sx(0)}
                y={sy(metrics.pBuyer)}
                width={Math.max(0, sx(metrics.qActual) - sx(0))}
                height={Math.max(0, sy(metrics.pSeller) - sy(metrics.pBuyer))}
                fill="rgba(224,79,38,0.24)"
              />
            )}

            {/* Deadweight Loss */}
            {metrics.dwl > 0.5 && metrics.qActual < metrics.qFree && (
              <polygon
                points={`${sx(metrics.qActual)},${sy(a - b * metrics.qActual)} ${sx(metrics.qFree)},${sy(metrics.pFree)} ${sx(metrics.qActual)},${sy(c + d * metrics.qActual)}`}
                fill="rgba(251,113,133,0.38)"
                stroke="rgba(251,113,133,0.9)"
                strokeWidth="1.25"
              />
            )}

            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(226,232,240,0.32)" strokeWidth="1.5" />
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="rgba(226,232,240,0.32)" strokeWidth="1.5" />

            {/* Demand Curve + Phosphor Under-Glow */}
            <line x1={sx(0)} y1={sy(a)} x2={sx(demandEndQ)} y2={sy(demandEndP)} stroke="rgba(56,189,248,0.28)" strokeWidth="7" strokeLinecap="round" />
            <line x1={sx(0)} y1={sy(a)} x2={sx(demandEndQ)} y2={sy(demandEndP)} stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
            <text x={sx(demandEndQ) - 6} y={sy(demandEndP) - 8} fill="#38BDF8" fontSize="11" fontFamily="monospace" fontWeight="700">
              D
            </text>

            {/* Supply Curve + Phosphor Under-Glow */}
            <line x1={sx(0)} y1={sy(c)} x2={sx(supplyEndQ)} y2={sy(supplyEndP)} stroke="rgba(45,212,160,0.25)" strokeWidth="7" strokeLinecap="round" />
            <line x1={sx(0)} y1={sy(c)} x2={sx(supplyEndQ)} y2={sy(supplyEndP)} stroke="#2DD4A0" strokeWidth="2.5" strokeLinecap="round" />
            <text x={sx(supplyEndQ) - 18} y={sy(supplyEndP) + 14} fill="#2DD4A0" fontSize="11" fontFamily="monospace" fontWeight="700">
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
                  strokeWidth="2.1"
                  strokeDasharray="6 4"
                />
                <text
                  x={sx(supplyTaxEndQ) - 6}
                  y={sy(supplyTaxEndP) - 8}
                  fill="#F59E0B"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                  textAnchor="end"
                >
                  S+t
                </text>
              </>
            )}

            {/* Price Ceiling */}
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
                  Ceiling ${priceCap}
                </text>
              </>
            )}

            {/* Equilibrium Guide Crosshairs & Signal Vermilion Node */}
            <line x1={sx(metrics.qActual)} y1={sy(metrics.pBuyer)} x2={sx(metrics.qActual)} y2={padT + plotH} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
            <line x1={padL} y1={sy(metrics.pBuyer)} x2={sx(metrics.qActual)} y2={sy(metrics.pBuyer)} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
            <circle cx={sx(metrics.qFree)} cy={sy(metrics.pFree)} r="4" fill="#94a3b8" opacity="0.6" />
            <circle cx={sx(metrics.qActual)} cy={sy(metrics.pBuyer)} r="10" fill="rgba(224,79,38,0.28)" />
            <circle cx={sx(metrics.qActual)} cy={sy(metrics.pBuyer)} r="5.5" fill="#E04F26" stroke="#0B0F16" strokeWidth="2" />
            {tax > 0 && (
              <circle cx={sx(metrics.qActual)} cy={sy(metrics.pSeller)} r="5" fill="#2DD4A0" stroke="#0B0F16" strokeWidth="2" />
            )}

            <text x={padL + plotW / 2} y={H - 4} fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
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

          <div className="mt-2 space-y-2">
            <div className="flex flex-wrap gap-x-3.5 gap-y-1 px-1 font-mono text-[10.5px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Consumer Surplus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Producer Surplus
              </span>
              {tax > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E04F26]" /> Tax Wedge
                </span>
              )}
              {metrics.dwl > 0.5 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-400" /> Deadweight Loss
                </span>
              )}
            </div>
            {compact && (
              <div className="alnd-readout-cell flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-1.5 font-mono text-[10.5px] text-slate-400">
                <span>
                  Demand: <strong className="text-sky-300">P = {a.toFixed(0)} - {b.toFixed(1)}Q</strong>
                </span>
                <span>
                  Supply: <strong className="text-emerald-300">P = {(c + tax).toFixed(0)} + {d.toFixed(1)}Q</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Physical Sliders + Recessed Telemetry Cells */}
        <div className={`flex flex-col justify-between ${compact ? "p-3.5 sm:p-4" : "p-5"}`} data-no-tilt="true">
          <div className={compact ? "space-y-3" : "space-y-3.5"}>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Excise tax (t)</span>
                <span className="font-mono font-semibold tabular-nums text-[#F0734B]">${tax.toFixed(0)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={tax}
                aria-label="Per-unit excise tax"
                onChange={(e) => setTax(Number(e.target.value))}
                style={{ "--thumb-color": "#E04F26" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Demand shift (ΔD)</span>
                <span className="font-mono font-semibold tabular-nums text-sky-400">
                  {dShift >= 0 ? `+${dShift}` : dShift}
                </span>
              </div>
              <input
                type="range"
                min={-30}
                max={30}
                step={2}
                value={dShift}
                aria-label="Demand shift"
                onChange={(e) => setDShift(Number(e.target.value))}
                style={{ "--thumb-color": "#38BDF8" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Supply cost shift (ΔS)</span>
                <span className="font-mono font-semibold tabular-nums text-emerald-400">
                  {sShift >= 0 ? `+${sShift}` : sShift}
                </span>
              </div>
              <input
                type="range"
                min={-24}
                max={24}
                step={2}
                value={sShift}
                aria-label="Supply cost shift"
                onChange={(e) => setSShift(Number(e.target.value))}
                style={{ "--thumb-color": "#2DD4A0" } as React.CSSProperties}
                className="alnd-range"
              />
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="flex min-h-[34px] items-center justify-between text-xs text-slate-300">
                <span className="font-medium">Price ceiling cap</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={capEnabled}
                  aria-label="Toggle price ceiling cap"
                  onClick={() => setCapEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                    capEnabled
                      ? "border-[#E04F26]/70 bg-[#E04F26]/35 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]"
                      : "border-white/15 bg-black/50 shadow-[inset_0_1.5px_4px_rgba(0,0,0,0.75)]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-gradient-to-b from-white to-slate-300 shadow-[0_1px_4px_rgba(0,0,0,0.6)] transition-transform ${
                      capEnabled ? "translate-x-5.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              {capEnabled && (
                <div className="mt-1.5">
                  <div className="mb-1 flex justify-between font-mono text-[11px] text-rose-300">
                    <span>Ceiling price</span>
                    <span className="tabular-nums">${priceCap}</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={Math.round(maxP * 0.85)}
                    step={1}
                    value={priceCap}
                    aria-label="Price ceiling cap"
                    onChange={(e) => setPriceCap(Number(e.target.value))}
                    style={{ "--thumb-color": "#FB7185" } as React.CSSProperties}
                    className="alnd-range"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2 font-mono text-xs">
            <div className="alnd-readout-cell rounded-lg px-2.5 py-2">
              <div className="truncate text-[10px] text-slate-400">Quantity Q*</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-semibold tabular-nums text-white">
                {metrics.qActual.toFixed(1)}
              </div>
            </div>
            <div className="alnd-readout-cell rounded-lg px-2.5 py-2">
              <div className="truncate text-[10px] text-slate-400">Buyer / Seller</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-semibold tabular-nums text-sky-300">
                ${metrics.pBuyer.toFixed(0)} / ${metrics.pSeller.toFixed(0)}
              </div>
            </div>
            <div className="alnd-readout-cell rounded-lg px-2.5 py-2">
              <div className="truncate text-[10px] text-slate-400">CS + PS</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-semibold tabular-nums text-emerald-300">
                ${metrics.cs.toFixed(0)} + ${metrics.ps.toFixed(0)}
              </div>
            </div>
            <div className="alnd-readout-cell rounded-lg px-2.5 py-2">
              <div className="truncate text-[10px] text-slate-400">Tax / DWL</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-semibold tabular-nums text-[#F59E0B]">
                ${metrics.taxRev.toFixed(0)} / ${metrics.dwl.toFixed(0)}
              </div>
            </div>
          </div>

          {metrics.buyerBurdenShare !== null && (
            <p className="mt-2.5 text-[11px] leading-snug text-slate-400">
              Tax split: buyers pay{" "}
              <span className="font-mono font-semibold text-white">{metrics.buyerBurdenShare}%</span>, sellers
              absorb <span className="font-mono font-semibold text-white">{100 - metrics.buyerBurdenShare}%</span>.
            </p>
          )}
        </div>
      </div>
    </div>
  );

  if (compact) return well;

  return (
    <div className="space-y-6">
      <div className="alnd-chassis">{well}</div>

      {/* Tactile Intuition Check Card */}
      <div className="alnd-plate rounded-2xl p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-semibold text-[#0E131B] dark:text-white">
            Test your intuition before dragging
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

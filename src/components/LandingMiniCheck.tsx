"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

export function LandingMiniCheck() {
  const [picked, setPicked] = useState<number | null>(null);

  return (
    <div className="alnd-plate flex flex-col justify-between rounded-2xl p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#0E131B]">
            Commit before revealing
          </h3>
          <span className="font-mono text-[11px] font-medium text-[#E04F26]">Lead-and-Reveal</span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#4A5565]">
          Worked problems ask you for the next strategic move before unlocking the algebra.
        </p>

        <div className="mt-4 rounded-xl border border-[#0E131B]/10 bg-[#F3F5F8] p-3.5 shadow-[inset_0_1.5px_4px_rgba(14,19,27,0.08)]">
          <p className="text-xs font-medium text-[#0E131B]">
            If an excise tax doubles from $10 to $20, what happens to deadweight loss?
          </p>
          <div className="mt-2.5 grid gap-2">
            {[
              { label: "Doubles (2x)", correct: false },
              { label: "Quadruples (4x)", correct: true },
            ].map((opt, idx) => {
              const selected = picked === idx;
              const revealed = picked !== null;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setPicked(idx)}
                  className={`flex min-h-[38px] items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                    !revealed
                      ? "alnd-keycap-secondary cursor-pointer"
                      : opt.correct
                        ? "border-emerald-600 bg-emerald-500/14 text-emerald-950"
                        : selected
                          ? "border-rose-500 bg-rose-500/12 text-rose-950"
                          : "border-[#0E131B]/10 bg-white/60 text-[#667385]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded border border-current/15 font-mono text-[10px]">
                      {idx === 0 ? "A" : "B"}
                    </span>
                    {opt.label}
                  </span>
                  {revealed && opt.correct && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  {revealed && selected && !opt.correct && <XCircle className="h-4 w-4 text-rose-500" />}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="mt-3 rounded-lg border border-emerald-600/25 bg-white px-3 py-2 font-mono text-[11px] text-[#0E131B]">
              DWL = 1/2 * dQ * t scales with t^2, so doubling t quadruples lost surplus.
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 font-mono text-[11px] text-[#667385]">
        {picked === null ? "Try clicking an option above" : "Derivation unlocked after commitment"}
      </p>
    </div>
  );
}

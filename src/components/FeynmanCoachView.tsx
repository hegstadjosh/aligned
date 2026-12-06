"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { FeynmanEvaluationData } from "@/lib/schemas/pack";
import { byokHeaders } from "@/lib/byok";
import { MathMarkdown } from "@/components/MathMarkdown";

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function FeynmanCoachView({
  packSlug,
  concepts,
  initialConceptLabel,
  onCitationClick,
}: {
  packSlug: string;
  concepts: Array<{ key: string; label: string; oneLine: string }>;
  initialConceptLabel?: string | null;
  onCitationClick?: (chunkIndex: number) => void;
}) {
  const defaultOption = initialConceptLabel || concepts[0]?.label || "The core argument of this reading";
  const [selectedConcept, setSelectedConcept] = useState(defaultOption);
  const [explanation, setExplanation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FeynmanEvaluationData | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecLike | null>(null);

  useEffect(() => {
    if (initialConceptLabel) setSelectedConcept(initialConceptLabel);
  }, [initialConceptLabel]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    setMicSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev) => {
      let chunk = "";
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res?.isFinal && res[0]?.transcript) {
          chunk += `${res[0].transcript.trim()} `;
        }
      }
      if (chunk.trim()) {
        setExplanation((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (explanation.trim().length < 20) {
      setError("Explain it in at least two sentences (20+ characters) so AlignEd can check your reasoning.");
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/packs/${encodeURIComponent(packSlug)}/feynman`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          conceptLabel: selectedConcept,
          explanation: explanation.trim(),
        }),
      });
      const data = (await res.json()) as { evaluation?: FeynmanEvaluationData; error?: string };
      if (!res.ok || !data.evaluation) {
        setError(data.error || "Could not check your explanation.");
      } else {
        setResult(data.evaluation);
      }
    } catch {
      setError("Network error while checking your explanation. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const allOptions = [
    ...concepts.map((c) => c.label),
    "The entire reading in 60 seconds",
  ];

  return (
    <div className="space-y-6">
      <div className="alnd-plate rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">Teach It Back</h2>
            <p className="mt-1 max-w-[62ch] text-xs leading-relaxed opacity-80 sm:text-sm">
              Pick any concept and explain it in plain words as if teaching a friend. AlignEd checks
              your explanation directly against your reading and shows exactly what you nailed and what you missed.
            </p>
          </div>
          <span className="rounded-lg bg-[#E04F26]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E04F26]">
            Feynman check
          </span>
        </div>

        {/* Concept Picker Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {allOptions.map((label) => {
            const active = selectedConcept === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setSelectedConcept(label);
                  setResult(null);
                  setError(null);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#E04F26] bg-[#E04F26]/12 text-[#E04F26]"
                    : "border-current/12 opacity-80 hover:border-current/25 hover:opacity-100"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleCheck(e)} className="mt-4 space-y-3">
          <div className="relative">
            <textarea
              rows={5}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder={`Explain "${selectedConcept}" in your own words without looking back at the notes...`}
              className="w-full rounded-xl border border-current/16 bg-black/[0.02] p-3.5 text-sm leading-relaxed shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.06)] outline-none focus:border-[#E04F26] dark:bg-black/25"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              {micSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
                    listening
                      ? "border border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                      : "alnd-keycap-secondary"
                  }`}
                >
                  {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{listening ? "Stop recording" : "Speak out loud"}</span>
                </button>
              )}
              {explanation && (
                <button
                  type="button"
                  onClick={() => {
                    setExplanation("");
                    setResult(null);
                    setError(null);
                  }}
                  className="alnd-keycap-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="alnd-keycap-primary inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>{loading ? "Checking against source..." : "Check my explanation"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Diagnostic Feedback Card */}
      {result && (
        <div className="alnd-plate space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider opacity-65">
                Understanding Check
              </p>
              <h3 className="font-display mt-0.5 text-lg font-bold">{result.verdict}</h3>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-current/12 bg-black/[0.03] px-3.5 py-2 dark:bg-white/[0.04]">
              <span className="font-display text-2xl font-bold tabular-nums text-[#E04F26]">
                {result.clarityScore}%
              </span>
              <span className="font-mono text-[11px] opacity-70">clarity</span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/8 p-4">
              <div className="flex items-center gap-1.5 font-display text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>What you nailed</span>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed">
                {result.whatYouNailed.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <MathMarkdown inline content={pt} onCitationClick={onCitationClick} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
              <div className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4" />
                <span>What you missed or blurred</span>
              </div>
              {result.whatYouMissed.length === 0 ? (
                <p className="mt-2.5 text-xs opacity-80">
                  No major gaps detected on this concept. Try the follow-up probe below to push deeper.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed">
                  {result.whatYouMissed.map((m, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>
                        <MathMarkdown inline content={m.point} onCitationClick={onCitationClick} />
                        {m.citationRef && (
                          <span className="ml-1.5 font-mono text-[10px] font-semibold text-[#E04F26]">
                            {m.citationRef}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-current/10 bg-black/[0.025] p-4 text-xs leading-relaxed dark:bg-white/[0.03]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E04F26]">
              Exam-ready phrasing
            </p>
            <MathMarkdown
              content={result.sharperPhrasing}
              onCitationClick={onCitationClick}
              className="mt-1.5 text-sm font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E04F26]/25 bg-[#E04F26]/[0.06] p-4">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E04F26]">
                Next probe question
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed">{result.followUpQuestion}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedConcept(result.followUpQuestion);
                setExplanation("");
                setResult(null);
              }}
              className="alnd-keycap-primary h-9 shrink-0 rounded-xl px-4 text-xs font-semibold"
            >
              Answer follow-up
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

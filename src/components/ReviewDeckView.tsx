"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, RotateCcw, XCircle } from "lucide-react";
import {
  createInitialFsrsState,
  type FsrsPhase,
  type FsrsRating,
  type FsrsState,
  previewIntervals,
  scheduleFsrs,
} from "@/lib/fsrs";
import type { ReviewItemPrompt } from "@/lib/schemas/pack";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

export interface ReviewDeckItem {
  id: string;
  conceptKey: string;
  conceptLabel: string;
  kind: string;
  prompt: ReviewItemPrompt;
  fsrs: {
    phase: FsrsPhase;
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reps: number;
    lapses: number;
    dueAt: string;
    lastReviewedAt: string | null;
  };
}

function toFsrsState(raw: ReviewDeckItem["fsrs"]): FsrsState {
  return {
    phase: raw.phase,
    stability: raw.stability,
    difficulty: raw.difficulty,
    elapsedDays: raw.elapsedDays,
    scheduledDays: raw.scheduledDays,
    reps: raw.reps,
    lapses: raw.lapses,
    dueAt: new Date(raw.dueAt),
    lastReviewedAt: raw.lastReviewedAt ? new Date(raw.lastReviewedAt) : null,
  };
}

function normalizeClozeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\$+|\$+$/g, "")
    .replace(/\s+/g, " ");
}

const PHASE_LABEL: Record<FsrsPhase, string> = {
  new: "New",
  learning: "Learning",
  review: "Review",
  relearning: "Relearning",
};

export function ReviewDeckView({
  items,
  conceptFilter,
  enableKeyboardShortcuts = true,
  onClearFilter,
  onReviewRecorded,
}: {
  items: ReviewDeckItem[];
  conceptFilter?: string | null;
  enableKeyboardShortcuts?: boolean;
  onClearFilter?: () => void;
  onReviewRecorded?: (itemId: string, next: FsrsState) => void;
}) {
  const [localStates, setLocalStates] = useState<Record<string, FsrsState>>({});
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [mcqChoice, setMcqChoice] = useState<number | null>(null);
  const [clozeInput, setClozeInput] = useState("");
  const [sessionReviewed, setSessionReviewed] = useState(0);

  useEffect(() => {
    setIndex(0);
    setRevealed(false);
    setMcqChoice(null);
    setClozeInput("");
  }, [conceptFilter]);

  const filtered = useMemo(() => {
    const base = conceptFilter ? items.filter((i) => i.conceptKey === conceptFilter) : items;
    const nowMs = Date.now();
    return [...base].sort((a, b) => {
      const aDue = (localStates[a.id]?.dueAt.getTime() ?? new Date(a.fsrs.dueAt).getTime()) <= nowMs ? 0 : 1;
      const bDue = (localStates[b.id]?.dueAt.getTime() ?? new Date(b.fsrs.dueAt).getTime()) <= nowMs ? 0 : 1;
      return aDue - bDue;
    });
  }, [items, conceptFilter, localStates]);

  const current = filtered[index % Math.max(1, filtered.length)];

  const currentState = useMemo(() => {
    if (!current) return createInitialFsrsState();
    return localStates[current.id] ?? toFsrsState(current.fsrs);
  }, [current, localStates]);

  const intervals = useMemo(() => previewIntervals(currentState), [currentState]);

  const clozeMatched = useMemo(() => {
    if (!current || current.prompt.kind !== "cloze") return false;
    const got = normalizeClozeAnswer(clozeInput);
    if (!got) return false;
    const targets = [current.prompt.answer, ...(current.prompt.acceptableAliases ?? [])].map(
      normalizeClozeAnswer,
    );
    return targets.includes(got);
  }, [current, clozeInput]);

  const rate = useCallback(
    async (rating: FsrsRating) => {
      if (!current) return;
      const now = new Date();
      const next = scheduleFsrs(currentState, rating, now);
      setLocalStates((prev) => ({ ...prev, [current.id]: next }));
      setSessionReviewed((c) => c + 1);
      setRevealed(false);
      setMcqChoice(null);
      setClozeInput("");
      setIndex((i) => (i + 1) % Math.max(1, filtered.length));
      onReviewRecorded?.(current.id, next);

      try {
        await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewItemId: current.id, rating }),
        });
      } catch {
        // local state already updated optimistically
      }
    },
    [current, currentState, filtered.length, onReviewRecorded],
  );

  useEffect(() => {
    if (!enableKeyboardShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLButtonElement ||
        target?.closest?.("button, a, [role='button']")
      ) {
        return;
      }
      if (e.code === "Space" && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void rate(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enableKeyboardShortcuts, revealed, rate]);

  if (!current) {
    return (
      <div className="alnd-plate space-y-3 rounded-2xl p-8 text-center text-sm">
        <p className="opacity-80">No review items available for this filter.</p>
        {conceptFilter && onClearFilter && (
          <button
            type="button"
            onClick={onClearFilter}
            className="alnd-keycap-secondary inline-flex h-10 items-center rounded-xl px-4 text-xs font-semibold"
          >
            Show all cards
          </button>
        )}
      </div>
    );
  }

  const kindLabel: Record<string, string> = {
    flashcard: "Flashcard",
    mcq: "Multiple choice",
    cloze: "Fill in the blank",
    mini_problem: "Quick apply",
  };

  const exportAnkiTsv = () => {
    const clean = (s: string) => s.replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
    const rows = filtered.map((item) => {
      let front = "";
      let back = "";
      if (item.prompt.kind === "flashcard") {
        front = item.prompt.front;
        back = item.prompt.back;
      } else if (item.prompt.kind === "mcq") {
        front = `${item.prompt.question}<br>${item.prompt.options.map((o, i) => `${LETTERS[i] ?? i + 1}) ${o}`).join("<br>")}`;
        back = `${item.prompt.options[item.prompt.correctIndex] ?? ""}<br><br>${item.prompt.explanation}`;
      } else if (item.prompt.kind === "cloze") {
        front = item.prompt.promptWithBlank.replace("{{blank}}", "____");
        back = `${item.prompt.answer}<br><br>${item.prompt.explanation}`;
      } else {
        front = item.prompt.prompt;
        back = `${item.prompt.keyResult}<br><br>${item.prompt.solutionSteps}`;
      }
      return `${clean(front)}\t${clean(back)}\t${clean(item.conceptLabel)}`;
    });
    const blob = new Blob([rows.join("\n")], { type: "text/tab-separated-values;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aligned-anki-cards.tsv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 pb-3">
      {/* Compact Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-sm font-bold">
            Card {(index % filtered.length) + 1} of {filtered.length}
          </span>
          <span className="font-mono text-xs tabular-nums text-[#0D8A6A] dark:text-emerald-400">
            {sessionReviewed} rated this session
          </span>
        </div>
        <div className="flex items-center gap-2">
          {conceptFilter && onClearFilter && (
            <button
              type="button"
              onClick={onClearFilter}
              className="alnd-keycap-secondary inline-flex h-9 items-center rounded-lg px-3 font-mono text-[11px] font-medium text-[#E04F26]"
            >
              {current.conceptLabel} ×
            </button>
          )}
          <button
            type="button"
            onClick={exportAnkiTsv}
            className="alnd-keycap-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Anki .tsv</span>
          </button>
          <button
            type="button"
            aria-label="Restart review deck"
            onClick={() => {
              setIndex(0);
              setRevealed(false);
              setMcqChoice(null);
              setClozeInput("");
            }}
            className="alnd-keycap-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      {/* Physical 3D Stacked Index Card Surface */}
      <div className="alnd-card-stack">
        <div className="alnd-plate flex min-h-[260px] flex-col justify-between rounded-2xl p-5 sm:p-7">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3 text-xs">
              <span className="font-mono font-semibold text-[#E04F26]">
                {kindLabel[current.prompt.kind] ?? current.kind}
              </span>
              <span className="font-mono text-[11px] text-[#4A5565] dark:text-slate-400">
                {current.conceptLabel} ({PHASE_LABEL[currentState.phase] ?? currentState.phase})
              </span>
            </div>

          {current.prompt.kind === "flashcard" && (
            <div className="space-y-4">
              <MathMarkdown content={current.prompt.front} className="text-base font-medium leading-relaxed" />
              {current.prompt.hint && !revealed && (
                <p className="text-xs opacity-65">
                  Hint: <MathMarkdown inline content={current.prompt.hint} />
                </p>
              )}
              {revealed && (
                <div className="rounded-xl border border-current/10 bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                  <p className="mb-1.5 font-mono text-[11px] font-semibold text-[#0D8A6A] dark:text-emerald-400">
                    Answer
                  </p>
                  <MathMarkdown content={current.prompt.back} className="text-sm leading-relaxed" />
                </div>
              )}
            </div>
          )}

          {current.prompt.kind === "mcq" && (
            <div className="space-y-3.5">
              <MathMarkdown content={current.prompt.question} className="text-base font-medium leading-relaxed" />
              <div className="grid gap-2.5 sm:grid-cols-2">
                {current.prompt.options.map((opt, idx) => {
                  const mcqPrompt = current.prompt as Extract<ReviewItemPrompt, { kind: "mcq" }>;
                  const isCorrect = idx === mcqPrompt.correctIndex;
                  const isPicked = mcqChoice === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={revealed}
                      onClick={() => {
                        setMcqChoice(idx);
                        setRevealed(true);
                      }}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                        !revealed
                          ? "alnd-keycap-secondary cursor-pointer"
                          : isCorrect
                            ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium"
                            : isPicked
                              ? "cursor-default border-rose-500 bg-rose-500/12"
                              : "cursor-default border-current/10 opacity-55"
                      }`}
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/15 bg-black/[0.04] font-mono text-[10px] font-semibold dark:bg-white/10">
                        {revealed && isCorrect ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : revealed && isPicked && !isCorrect ? (
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                        ) : (
                          LETTERS[idx] ?? idx + 1
                        )}
                      </span>
                      <MathMarkdown inline content={opt} />
                    </button>
                  );
                })}
              </div>
              {revealed && (
                <div className="border-t border-current/10 pt-3.5 text-sm leading-relaxed opacity-90">
                  <MathMarkdown content={current.prompt.explanation} />
                </div>
              )}
            </div>
          )}

          {current.prompt.kind === "cloze" && (
            <div className="space-y-3.5">
              <MathMarkdown
                content={current.prompt.promptWithBlank}
                className="text-base font-medium leading-relaxed"
              />
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={clozeInput}
                  disabled={revealed}
                  onChange={(e) => setClozeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setRevealed(true);
                  }}
                  placeholder="Type the missing term or expression..."
                  className="h-11 min-w-[220px] flex-1 rounded-xl border border-current/18 bg-black/[0.02] px-3.5 text-sm shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.06)] outline-none focus:border-[#E04F26] disabled:opacity-70 dark:bg-black/25"
                />
                {!revealed && (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="alnd-keycap-primary h-11 rounded-xl px-4 text-xs font-semibold"
                  >
                    Check answer
                  </button>
                )}
              </div>
              {revealed && (
                <div className="space-y-2 border-t border-current/10 pt-3.5 text-sm">
                  {clozeMatched ? (
                    <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Exact match: <MathMarkdown inline content={current.prompt.answer} />
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      <span>
                        You wrote {clozeInput.trim() || "(blank)"} / Expected{" "}
                        <MathMarkdown inline content={current.prompt.answer} />
                      </span>
                    </div>
                  )}
                  <MathMarkdown content={current.prompt.explanation} className="text-sm opacity-85" />
                </div>
              )}
            </div>
          )}

          {current.prompt.kind === "mini_problem" && (
            <div className="space-y-4">
              <MathMarkdown content={current.prompt.prompt} className="text-base font-medium leading-relaxed" />
              {revealed && (
                <div className="space-y-2 rounded-xl border border-current/10 bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                  <div className="font-mono text-xs font-semibold text-[#E04F26]">
                    Key result: <MathMarkdown inline content={current.prompt.keyResult} />
                  </div>
                  <MathMarkdown content={current.prompt.solutionSteps} className="text-sm leading-relaxed" />
                </div>
              )}
            </div>
          )}

          </div>

          {/* Reveal or Tactile FSRS-5 4-Keycap Rating Bar */}
          <div className="mt-6 border-t border-current/10 pt-5">
            {!revealed ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="alnd-keycap-primary inline-flex h-11 w-full max-w-xs items-center justify-center gap-2.5 rounded-xl px-5 text-sm font-semibold"
                >
                  <span>Reveal answer</span>
                  {enableKeyboardShortcuts && (
                    <kbd className="rounded-md border border-white/30 bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                      Space
                    </kbd>
                  )}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    { r: 1 as FsrsRating, label: "Again", key: "1", accent: "text-rose-700 dark:text-rose-300 border-rose-500/40" },
                    { r: 2 as FsrsRating, label: "Hard", key: "2", accent: "text-amber-700 dark:text-amber-300 border-amber-500/40" },
                    { r: 3 as FsrsRating, label: "Good", key: "3", accent: "text-emerald-700 dark:text-emerald-300 border-emerald-600/45" },
                    { r: 4 as FsrsRating, label: "Easy", key: "4", accent: "text-sky-700 dark:text-sky-300 border-sky-500/45" },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.r}
                    type="button"
                    onClick={() => void rate(b.r)}
                    className={`alnd-keycap-secondary flex min-h-[50px] flex-col items-center justify-center rounded-xl py-2 ${b.accent}`}
                  >
                    <span className="text-xs font-semibold">
                      {enableKeyboardShortcuts ? `${b.label} [${b.key}]` : b.label}
                    </span>
                    <span className="mt-0.5 font-mono text-[11px] tabular-nums opacity-80">
                      {intervals[b.r]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {enableKeyboardShortcuts && (
        <div className="flex flex-wrap items-center justify-center gap-4 pt-3 font-mono text-[11px] text-[#4A5565] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-current/20 bg-white/70 px-1.5 py-0.5 text-[10px] dark:bg-white/5">
              Space
            </kbd>
            Flip card
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-current/20 bg-white/70 px-1.5 py-0.5 text-[10px] dark:bg-white/5">
              1-4
            </kbd>
            Rate recall
          </span>
        </div>
      )}
    </div>
  );
}

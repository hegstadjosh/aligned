"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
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

  // Reset card state cleanly whenever concept filter changes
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
      <div className="space-y-3 rounded-xl border border-current/12 p-8 text-center text-sm opacity-80">
        <p>No review items available for this filter.</p>
        {conceptFilter && onClearFilter && (
          <button
            type="button"
            onClick={onClearFilter}
            className="inline-flex h-10 items-center rounded-lg border border-current/18 px-4 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
          >
            Show all cards
          </button>
        )}
      </div>
    );
  }

  const kindLabel: Record<string, string> = {
    flashcard: "Flashcard",
    mcq: "Multiple Choice",
    cloze: "Cloze Recall",
    mini_problem: "Mini-Problem",
  };

  return (
    <div className="space-y-4">
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/12 pb-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
            Spaced Review · FSRS-5
          </span>
          <span className="opacity-45">·</span>
          <span className="tabular-nums opacity-75">
            Card {(index % filtered.length) + 1} / {filtered.length}
          </span>
          <span className="opacity-45">·</span>
          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
            {sessionReviewed} rated this session
          </span>
        </div>
        <div className="flex items-center gap-2">
          {conceptFilter && onClearFilter && (
            <button
              type="button"
              onClick={onClearFilter}
              className="h-9 rounded-md border border-blue-600/35 bg-blue-600/10 px-2.5 text-[11px] text-blue-700 dark:text-sky-300"
            >
              Concept: {current.conceptLabel} ×
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setRevealed(false);
              setMcqChoice(null);
              setClozeInput("");
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 opacity-75 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      {/* Main Active Card Surface */}
      <div className="rounded-xl border border-current/14 bg-white/80 p-6 shadow-[0_12px_30px_-18px_rgba(0,0,0,0.2)] dark:bg-[#111520]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <span className="rounded border border-current/15 px-2 py-0.5 uppercase tracking-wider">
            {kindLabel[current.prompt.kind] ?? current.kind}
          </span>
          <span className="opacity-65">
            {current.conceptLabel} · {PHASE_LABEL[currentState.phase] ?? currentState.phase}
          </span>
        </div>

        {/* Kind-specific front */}
        {current.prompt.kind === "flashcard" && (
          <div className="space-y-4">
            <MathMarkdown content={current.prompt.front} className="text-base font-medium leading-relaxed" />
            {current.prompt.hint && !revealed && (
              <p className="text-xs opacity-65">
                Hint: <MathMarkdown inline content={current.prompt.hint} />
              </p>
            )}
            {revealed && (
              <div className="border-t border-current/12 pt-4">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider opacity-60">Answer</p>
                <MathMarkdown content={current.prompt.back} className="text-sm leading-relaxed" />
              </div>
            )}
          </div>
        )}

        {current.prompt.kind === "mcq" && (
          <div className="space-y-3">
            <MathMarkdown content={current.prompt.question} className="text-base font-medium leading-relaxed" />
            <div className="grid gap-2 sm:grid-cols-2">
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
                    className={`rounded-lg border px-3.5 py-2.5 text-left text-sm transition ${
                      !revealed
                        ? "border-current/15 hover:border-blue-600/60"
                        : isCorrect
                          ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium"
                          : isPicked
                            ? "cursor-default border-rose-500 bg-rose-500/12"
                            : "cursor-default border-current/10 opacity-55"
                    }`}
                  >
                    <MathMarkdown inline content={opt} />
                  </button>
                );
              })}
            </div>
            {revealed && (
              <div className="border-t border-current/12 pt-3 text-sm opacity-90">
                <MathMarkdown content={current.prompt.explanation} />
              </div>
            )}
          </div>
        )}

        {current.prompt.kind === "cloze" && (
          <div className="space-y-3">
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
                className="h-10 min-w-[220px] flex-1 rounded-lg border border-current/20 bg-transparent px-3 text-sm outline-none focus:border-blue-600 disabled:opacity-70"
              />
              {!revealed && (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="h-10 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800"
                >
                  Check Answer
                </button>
              )}
            </div>
            {revealed && (
              <div className="space-y-1.5 border-t border-current/12 pt-3 text-sm">
                {clozeMatched ? (
                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Exact match · Target answer:{" "}
                      <MathMarkdown inline content={current.prompt.answer} />
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-1.5 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    <span>
                      You wrote: {clozeInput.trim() || "(blank)"} · Expected:{" "}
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
              <div className="space-y-2 border-t border-current/12 pt-4">
                <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-blue-700 dark:text-sky-400">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Key result: <MathMarkdown inline content={current.prompt.keyResult} />
                  </span>
                </div>
                <MathMarkdown content={current.prompt.solutionSteps} className="text-sm leading-relaxed" />
              </div>
            )}
          </div>
        )}

        {/* Reveal or FSRS-5 4-Button Rating Bar */}
        <div className="mt-6 border-t border-current/10 pt-4">
          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="h-11 w-full rounded-lg bg-neutral-900 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              {enableKeyboardShortcuts ? "Reveal Answer (Space)" : "Reveal Answer"}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { r: 1 as FsrsRating, label: "Again", key: "1", cls: "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300" },
                  { r: 2 as FsrsRating, label: "Hard", key: "2", cls: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300" },
                  { r: 3 as FsrsRating, label: "Good", key: "3", cls: "border-emerald-600/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
                  { r: 4 as FsrsRating, label: "Easy", key: "4", cls: "border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-sky-300" },
                ] as const
              ).map((b) => (
                <button
                  key={b.r}
                  type="button"
                  onClick={() => void rate(b.r)}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg border py-2.5 transition hover:brightness-95 ${b.cls}`}
                >
                  <span className="text-xs font-semibold">
                    {enableKeyboardShortcuts ? `${b.label} (${b.key})` : b.label}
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
  );
}

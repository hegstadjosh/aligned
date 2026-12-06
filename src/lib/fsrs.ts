/**
 * FSRS-5 Multi-Type Spaced Repetition Scheduler
 *
 * Implements the Free Spaced Repetition Scheduler v5 forgetting curve:
 *   R(t, S) = (1 + (19/81) * t / S)^(-0.5)
 * across all answerable item types (flashcards, MCQs, cloze deletions, mini-problems),
 * plus per-concept mastery aggregation.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy
export type FsrsPhase = "new" | "learning" | "review" | "relearning";

export interface FsrsState {
  phase: FsrsPhase;
  stability: number; // days
  difficulty: number; // 1..10
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  dueAt: Date;
  lastReviewedAt: Date | null;
}

// Default FSRS-5 weights (open-spaced-repetition standard defaults)
const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655,
  0.6621,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81;
const REQUEST_RETENTION = 0.9;

export function createInitialFsrsState(now: Date = new Date()): FsrsState {
  return {
    phase: "new",
    stability: 0,
    difficulty: 5.0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: null,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function retrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + FACTOR * (Math.max(0, elapsedDays) / stability), DECAY);
}

function nextIntervalDays(stability: number): number {
  const raw = (stability / FACTOR) * (Math.pow(REQUEST_RETENTION, 1 / DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

function initDifficulty(rating: FsrsRating): number {
  return clamp(W[4] - Math.exp(W[5] * (rating - 1)) + 1, 1, 10);
}

function initStability(rating: FsrsRating): number {
  return Math.max(0.1, W[rating - 1] ?? 1.0);
}

function nextDifficulty(d: number, rating: FsrsRating): number {
  const delta = -W[6] * (rating - 3);
  const damped = d + delta * ((10 - d) / 9);
  const meanReverted = W[7] * initDifficulty(4) + (1 - W[7]) * damped;
  return clamp(meanReverted, 1, 10);
}

function nextRecallStability(d: number, s: number, r: number, rating: FsrsRating): number {
  const hardPenalty = rating === 2 ? W[15] : 1;
  const easyBonus = rating === 4 ? W[16] : 1;
  const growth =
    Math.exp(W[8]) *
    (11 - d) *
    Math.pow(s, -W[9]) *
    (Math.exp((1 - r) * W[10]) - 1) *
    hardPenalty *
    easyBonus;
  return Math.max(0.1, s * (1 + growth));
}

function nextForgetStability(d: number, s: number, r: number): number {
  const sFail =
    W[11] *
    Math.pow(d, -W[12]) *
    (Math.pow(s + 1, W[13]) - 1) *
    Math.exp((1 - r) * W[14]);
  return Math.max(0.1, Math.min(s, sFail));
}

export function scheduleFsrs(
  prev: FsrsState,
  rating: FsrsRating,
  now: Date = new Date(),
): FsrsState {
  const elapsedDays = prev.lastReviewedAt
    ? Math.max(0, (now.getTime() - prev.lastReviewedAt.getTime()) / 86_400_000)
    : 0;

  if (prev.phase === "new") {
    const s = initStability(rating);
    const d = initDifficulty(rating);
    if (rating === 1) {
      return {
        phase: "learning",
        stability: s,
        difficulty: d,
        elapsedDays: 0,
        scheduledDays: 1 / 1440, // 1 min
        reps: 1,
        lapses: 1,
        dueAt: new Date(now.getTime() + 60_000),
        lastReviewedAt: now,
      };
    }
    if (rating === 2) {
      return {
        phase: "learning",
        stability: s,
        difficulty: d,
        elapsedDays: 0,
        scheduledDays: 10 / 1440, // 10 min
        reps: 1,
        lapses: 0,
        dueAt: new Date(now.getTime() + 10 * 60_000),
        lastReviewedAt: now,
      };
    }
    const days = nextIntervalDays(s);
    return {
      phase: "review",
      stability: s,
      difficulty: d,
      elapsedDays: 0,
      scheduledDays: days,
      reps: 1,
      lapses: 0,
      dueAt: new Date(now.getTime() + days * 86_400_000),
      lastReviewedAt: now,
    };
  }

  const r = retrievability(elapsedDays, Math.max(0.1, prev.stability));
  const d = nextDifficulty(prev.difficulty, rating);

  if (rating === 1) {
    const s = nextForgetStability(d, Math.max(0.1, prev.stability), r);
    return {
      phase: "relearning",
      stability: s,
      difficulty: d,
      elapsedDays,
      scheduledDays: 5 / 1440, // 5 min
      reps: prev.reps + 1,
      lapses: prev.lapses + 1,
      dueAt: new Date(now.getTime() + 5 * 60_000),
      lastReviewedAt: now,
    };
  }

  const s =
    prev.phase === "learning" || prev.phase === "relearning"
      ? Math.max(0.5, prev.stability * Math.exp(W[17] * (rating - 3 + W[18])))
      : nextRecallStability(d, Math.max(0.1, prev.stability), r, rating);

  const days = nextIntervalDays(s);
  return {
    phase: "review",
    stability: s,
    difficulty: d,
    elapsedDays,
    scheduledDays: days,
    reps: prev.reps + 1,
    lapses: prev.lapses,
    dueAt: new Date(now.getTime() + days * 86_400_000),
    lastReviewedAt: now,
  };
}

export function formatIntervalLabel(days: number): string {
  const minutes = Math.round(days * 1440);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  if (days < 1) return `${Math.round(days * 24)}h`;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${(days / 30).toFixed(1)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

export function previewIntervals(
  prev: FsrsState,
  now: Date = new Date(),
): Record<FsrsRating, string> {
  return {
    1: formatIntervalLabel(scheduleFsrs(prev, 1, now).scheduledDays),
    2: formatIntervalLabel(scheduleFsrs(prev, 2, now).scheduledDays),
    3: formatIntervalLabel(scheduleFsrs(prev, 3, now).scheduledDays),
    4: formatIntervalLabel(scheduleFsrs(prev, 4, now).scheduledDays),
  };
}

export interface ConceptMasterySummary {
  conceptKey: string;
  conceptLabel: string;
  totalItems: number;
  reviewedItems: number;
  dueItems: number;
  masteryPct: number; // 0..100
}

export function computeConceptMastery(
  items: Array<{ id: string; conceptKey: string; conceptLabel: string }>,
  statesByItemId: Map<string, FsrsState>,
  now: Date = new Date(),
): ConceptMasterySummary[] {
  const grouped = new Map<
    string,
    { label: string; total: number; reviewed: number; due: number; scoreSum: number }
  >();

  for (const item of items) {
    const entry = grouped.get(item.conceptKey) ?? {
      label: item.conceptLabel,
      total: 0,
      reviewed: 0,
      due: 0,
      scoreSum: 0,
    };
    entry.total += 1;
    const st = statesByItemId.get(item.id);
    if (!st || st.phase === "new") {
      entry.due += 1;
    } else {
      entry.reviewed += 1;
      if (st.dueAt.getTime() <= now.getTime()) entry.due += 1;
      const elapsed = st.lastReviewedAt
        ? Math.max(0, (now.getTime() - st.lastReviewedAt.getTime()) / 86_400_000)
        : 0;
      const ret = retrievability(elapsed, Math.max(0.2, st.stability));
      const stabilityFactor = Math.min(1, Math.log1p(st.stability) / Math.log1p(14));
      entry.scoreSum += (0.55 * ret + 0.45 * stabilityFactor) * 100;
    }
    grouped.set(item.conceptKey, entry);
  }

  return Array.from(grouped.entries())
    .map(([conceptKey, g]) => ({
      conceptKey,
      conceptLabel: g.label,
      totalItems: g.total,
      reviewedItems: g.reviewed,
      dueItems: g.due,
      masteryPct: g.total > 0 ? Math.round(g.scoreSum / g.total) : 0,
    }))
    .sort((a, b) => a.masteryPct - b.masteryPct);
}

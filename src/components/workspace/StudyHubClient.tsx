"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Brain, Flame, Mic, Plus, Sparkles } from "lucide-react";
import type { SessionUser } from "@/server/auth";
import type { StudyHubData } from "@/server/packs";
import { ReviewDeckView, type ReviewDeckItem } from "@/components/ReviewDeckView";

export function StudyHubClient({
  user,
  hub,
  demoCards,
}: {
  user: SessionUser | null;
  hub: StudyHubData;
  demoCards: ReviewDeckItem[];
}) {
  const [showDemo, setShowDemo] = useState(false);

  // Honest zero-fake-data state when signed out with zero personal/guest kits!
  if (!hub.hasPersonalData) {
    return (
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:px-6 sm:py-10">
        <div className="alnd-plate rounded-2xl p-6 sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E04F26]/14 text-[#E04F26]">
            <Brain className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold sm:text-3xl">
            Your Daily Review Hub
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed opacity-80">
            {user
              ? "Once you create your first study kit, all your flashcards, fill-in-the-blank prompts, and weakest concepts automatically collect here into one daily review session."
              : "You have not created a study kit yet, so your personal review queue is empty. Upload a reading or paste notes to build your own deck, or sign in to track retention across classes."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/create"
              className="alnd-keycap-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Create My First Study Kit</span>
            </Link>
            {!user && (
              <Link
                href="/signin?returnTo=/study"
                className="alnd-keycap-secondary inline-flex h-11 items-center rounded-xl px-5 text-xs font-semibold"
              >
                Sign in to sync progress
              </Link>
            )}
          </div>
        </div>

        {/* Explicitly Labeled Optional Interactive Demo */}
        {demoCards.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold">
                  Want to see how spaced review feels first?
                </h2>
                <p className="text-xs opacity-70">
                  Optional 5-card sample deck spanning History, Neuroscience, and Computer Science (not saved to any account).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="alnd-keycap-secondary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#E04F26]" />
                <span>{showDemo ? "Hide sample round" : "Try 5-card sample round"}</span>
              </button>
            </div>

            {showDemo && (
              <div className="alnd-plate rounded-2xl p-4 sm:p-6">
                <div className="mb-4 flex items-center justify-between border-b border-current/10 pb-3 text-xs">
                  <span className="rounded-md bg-[#E04F26]/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E04F26]">
                    Sample Demo Deck
                  </span>
                  <span className="opacity-65">History · Neuroscience · Computer Science</span>
                </div>
                <ReviewDeckView items={demoCards} enableKeyboardShortcuts={true} />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Study Hub</h1>
          <p className="mt-1 text-sm opacity-75">
            One review queue across all your study kits, prioritizing the concepts you are closest to forgetting.
          </p>
        </div>
        <Link
          href="/create"
          className="alnd-keycap-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>New Study Kit</span>
        </Link>
      </div>

      {/* Real Personal / Session Telemetry Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="alnd-plate rounded-2xl p-4">
          <div className="font-mono text-[11px] opacity-65">Due right now</div>
          <div className="font-display mt-1 text-2xl font-bold tabular-nums text-[#E04F26]">
            {hub.dueCards} cards
          </div>
          <div className="mt-1 text-xs opacity-70">Across {hub.packBreakdown.length} study kit{hub.packBreakdown.length === 1 ? "" : "s"}</div>
        </div>
        <div className="alnd-plate rounded-2xl p-4">
          <div className="font-mono text-[11px] opacity-65">Cards reviewed</div>
          <div className="font-display mt-1 text-2xl font-bold tabular-nums">
            {hub.reviewedCards} / {hub.totalCards}
          </div>
          <div className="mt-1 text-xs opacity-70">Flashcards, fill-in-blank &amp; MCQs</div>
        </div>
        <div className="alnd-plate rounded-2xl p-4">
          <div className="font-mono text-[11px] opacity-65">Average retention</div>
          <div className="font-display mt-1 text-2xl font-bold tabular-nums text-[#0D8A6A] dark:text-emerald-400">
            {hub.reviewedCards > 0 ? `${hub.avgMastery}%` : "Starting"}
          </div>
          <div className="mt-1 text-xs opacity-70">Adapts automatically as you rate cards</div>
        </div>
      </div>

      {/* Mixed Cross-Kit Review Deck */}
      <section className="space-y-3">
        <h2 className="font-display flex items-center gap-2 text-base font-bold">
          <Flame className="h-4 w-4 text-[#E04F26]" />
          <span>Active Review Session</span>
        </h2>
        <ReviewDeckView items={hub.dueItems} enableKeyboardShortcuts={true} />
      </section>

      {/* Weakest Concepts Radar -> Jump Straight Into Teach It Back */}
      {hub.weakestConcepts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold">Focus Radar (Weakest Concepts First)</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {hub.weakestConcepts.slice(0, 6).map((c) => (
              <div
                key={`${c.packSlug}-${c.conceptKey}`}
                className="alnd-plate flex items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-bold">{c.conceptLabel}</div>
                  <div className="truncate text-xs opacity-65">{c.packTitle}</div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-current/10">
                    <div
                      className="h-full rounded-full bg-[#E04F26]"
                      style={{ width: `${Math.max(8, c.masteryPct)}%` }}
                    />
                  </div>
                </div>
                <Link
                  href={`/pack/${c.packSlug}`}
                  className="alnd-keycap-secondary inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Mic className="h-3.5 w-3.5 text-[#E04F26]" />
                  <span>Drill</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Brain, FlaskConical, ListChecks } from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import { InteractiveLabHost } from "@/components/labs/InteractiveLabHost";
import { MathMarkdown } from "@/components/MathMarkdown";
import { ProblemSetView } from "@/components/ProblemSetView";
import { ReviewDeckView } from "@/components/ReviewDeckView";

type PreviewTab = "lab" | "guide" | "problems" | "review";

export function LandingInteractiveHero({ packs }: { packs: HydratedPack[] }) {
  const [selectedSlug, setSelectedSlug] = useState(packs[0]?.slug ?? "");
  const [activeTab, setActiveTab] = useState<PreviewTab>("lab");

  const activePack = packs.find((p) => p.slug === selectedSlug) ?? packs[0];
  if (!activePack) return null;

  const firstLab = activePack.interactiveLabs[0];

  return (
    <div className="space-y-4">
      {/* Course Pack Selector Row (Flat hairline segmented tabs, zero pill clutter) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3">
        <div
          className="flex max-w-full items-center gap-1.5 overflow-x-auto whitespace-nowrap"
          role="tablist"
          aria-label="Flagship courses"
        >
          {packs.map((pack) => {
            const active = pack.slug === activePack.slug;
            return (
              <button
                key={pack.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedSlug(pack.slug);
                  setActiveTab("lab");
                }}
                className={`h-9 shrink-0 rounded-lg px-3.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#111318] text-white shadow-xs"
                    : "border border-black/10 bg-white/70 text-[#57534e] hover:border-black/25 hover:text-[#111318]"
                }`}
              >
                {pack.subject}
              </button>
            );
          })}
        </div>

        <Link
          href={`/pack/${activePack.slug}`}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-[#1e40af] hover:underline"
        >
          Open full studio
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-lg border border-black/10 bg-[#f2efe9] p-1">
          {(
            [
              { id: "lab" as PreviewTab, label: "Interactive Lab", icon: FlaskConical },
              { id: "guide" as PreviewTab, label: "Cited Guide", icon: BookOpen },
              { id: "problems" as PreviewTab, label: "Lead-and-Reveal", icon: ListChecks },
              { id: "review" as PreviewTab, label: `FSRS-5 (${activePack.reviewItems.length})`, icon: Brain },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition ${
                  isActive
                    ? "bg-white text-[#111318] shadow-xs"
                    : "text-[#57534e] hover:text-[#111318]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[11px] text-[#57534e]">
          Live $0 interactive preview · no account needed
        </span>
      </div>

      {/* Active Surface */}
      <div>
        {activeTab === "lab" && firstLab && <InteractiveLabHost key={activePack.slug} lab={firstLab} />}

        {activeTab === "guide" && activePack.studyGuide && (
          <div key={activePack.slug} className="rounded-xl border border-black/10 bg-white p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1e40af]">
              Source-Grounded Study Guide
            </p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-[#111318]">
              {activePack.title}
            </h3>
            <MathMarkdown
              content={activePack.studyGuide.overview}
              className="mt-2 text-sm leading-relaxed text-[#57534e]"
            />
            <div className="mt-5 space-y-5 border-t border-black/10 pt-5">
              {activePack.studyGuide.sections.slice(0, 2).map((sec) => (
                <div key={sec.id}>
                  <h4 className="text-base font-semibold text-[#111318]">{sec.heading}</h4>
                  <MathMarkdown content={sec.bodyMarkdown} className="mt-1.5 text-sm text-[#111318]/90" />
                  <p className="mt-2 border-l-2 border-[#1e40af] pl-3 text-xs font-medium text-[#1e40af]">
                    Key takeaway: <MathMarkdown inline content={sec.takeaway} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "problems" && activePack.problemSet && (
          <div key={activePack.slug} className="rounded-xl border border-black/10 bg-white p-6">
            <ProblemSetView
              data={{
                instructions: activePack.problemSet.instructions,
                problems: activePack.problemSet.problems.slice(0, 1),
              }}
              packSlug={activePack.slug}
            />
          </div>
        )}

        {activeTab === "review" && (
          <ReviewDeckView
            key={activePack.slug}
            items={activePack.reviewItems}
            enableKeyboardShortcuts={false}
          />
        )}
      </div>
    </div>
  );
}

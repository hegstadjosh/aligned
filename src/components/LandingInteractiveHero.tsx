"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Brain, FlaskConical, ListChecks } from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import { InteractiveLabHost } from "@/components/labs/InteractiveLabHost";
import { MathMarkdown } from "@/components/MathMarkdown";
import { ProblemSetView } from "@/components/ProblemSetView";
import { ReviewDeckView } from "@/components/ReviewDeckView";
import { DepthStage } from "@/components/DepthStage";

type PreviewTab = "lab" | "guide" | "problems" | "review";

const SHORT_SUBJECT: Record<string, string> = {
  "micro-equilibrium-taxes": "Microeconomics",
  "strategic-game-theory": "Game Theory",
  "optimization-ml-landscapes": "ML & Math",
};

export function LandingInteractiveHero({ packs }: { packs: HydratedPack[] }) {
  const [selectedSlug, setSelectedSlug] = useState(packs[0]?.slug ?? "");
  const [activeTab, setActiveTab] = useState<PreviewTab>("lab");

  const activePack = packs.find((p) => p.slug === selectedSlug) ?? packs[0];
  if (!activePack) return null;

  const firstLab = activePack.interactiveLabs[0];

  return (
    <DepthStage maxTilt={1.5}>
      <div className="alnd-chassis">
        {/* Top Hardware Control Bar inside the Brushed Bezel */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 pt-1">
          <div
            className="alnd-trough flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl p-1"
            role="tablist"
            aria-label="Open flagship courses"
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
                  className={`h-8 shrink-0 rounded-lg px-3 text-xs font-semibold transition ${
                    active
                      ? "alnd-pill-active"
                      : "text-[#4A5565] hover:text-[#0E131B]"
                  }`}
                >
                  {SHORT_SUBJECT[pack.slug] ?? pack.subject}
                </button>
              );
            })}
          </div>

          <Link
            href={`/pack/${activePack.slug}`}
            className="alnd-keycap-secondary hidden h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold sm:inline-flex"
          >
            <span>Open Studio</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#E04F26]" />
          </Link>
        </div>

        {/* Active Instrument Viewport */}
        <div>
          {activeTab === "lab" && firstLab && (
            <InteractiveLabHost key={activePack.slug} lab={firstLab} compact />
          )}

          {activeTab === "guide" && activePack.studyGuide && (
            <div
              key={activePack.slug}
              className="max-h-[410px] overflow-y-auto rounded-[13px] border border-[#0E131B]/10 bg-white p-5 shadow-[inset_0_1px_4px_rgba(14,19,27,0.06)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#0E131B]">
                  {activePack.title}
                </h3>
                <span className="font-mono text-[11px] font-medium text-[#E04F26]">Cited notes</span>
              </div>
              <MathMarkdown
                content={activePack.studyGuide.overview}
                className="mt-2 text-sm leading-relaxed text-[#4A5565]"
              />
              <div className="mt-4 space-y-4 border-t border-[#0E131B]/10 pt-4">
                {activePack.studyGuide.sections.slice(0, 2).map((sec) => (
                  <div key={sec.id}>
                    <h4 className="font-display text-sm font-semibold text-[#0E131B]">{sec.heading}</h4>
                    <MathMarkdown
                      content={sec.bodyMarkdown}
                      className="mt-1 text-xs leading-relaxed text-[#0E131B]/85"
                    />
                    <p className="mt-2 border-l-2 border-[#E04F26] pl-3 text-xs font-medium text-[#0E131B]">
                      Takeaway: <MathMarkdown inline content={sec.takeaway} />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "problems" && activePack.problemSet && (
            <div
              key={activePack.slug}
              className="max-h-[410px] overflow-y-auto rounded-[13px] border border-[#0E131B]/10 bg-white p-5 shadow-[inset_0_1px_4px_rgba(14,19,27,0.06)]"
            >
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
            <div
              key={activePack.slug}
              className="rounded-[13px] border border-[#0E131B]/10 bg-[#F3F5F8] p-4 shadow-[inset_0_1px_4px_rgba(14,19,27,0.06)]"
            >
              <ReviewDeckView
                items={activePack.reviewItems}
                enableKeyboardShortcuts={false}
              />
            </div>
          )}
        </div>

        {/* Bottom Hardware Mode Selector Tray inside the Bezel */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1 pt-2">
          <div className="alnd-trough flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl p-1">
            {(
              [
                { id: "lab" as PreviewTab, label: "Live Model", icon: FlaskConical },
                { id: "guide" as PreviewTab, label: "Cited Guide", icon: BookOpen },
                { id: "problems" as PreviewTab, label: "Worked Step", icon: ListChecks },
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
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
                    isActive
                      ? "alnd-pill-active font-semibold"
                      : "text-[#4A5565] hover:text-[#0E131B]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-[#E04F26]" : ""}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <Link
            href={`/pack/${activePack.slug}`}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#E04F26] sm:hidden"
          >
            <span>Open Studio</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </DepthStage>
  );
}

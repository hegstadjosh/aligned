"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Headphones,
  Layers,
  ListChecks,
  Mic,
} from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import { InteractiveLabHost } from "@/components/labs/InteractiveLabHost";
import { AudioBriefingView } from "@/components/AudioBriefingView";
import { ReviewDeckView } from "@/components/ReviewDeckView";
import { ProblemSetView } from "@/components/ProblemSetView";
import { StudyGuideView } from "@/components/StudyGuideView";

type ToolTab = "guide" | "visual" | "teach" | "audio" | "exam" | "cards";

export function LandingToolkitShowcase({ packs }: { packs: HydratedPack[] }) {
  const [activeTool, setActiveTool] = useState<ToolTab>("visual");

  // Prefer History -> Neuroscience -> CS for cross-disciplinary demonstrations
  const historyPack =
    packs.find((p) => p.slug === "ottoman-modernity-colonialism") ?? packs[0];
  if (!historyPack) return null;

  const neuroPack =
    packs.find((p) => p.slug === "synaptic-transmission-plasticity") ??
    packs[1] ??
    historyPack;
  const csPack =
    packs.find((p) => p.slug === "virtual-memory-page-tables") ??
    packs[2] ??
    historyPack;

  const tools: Array<{
    id: ToolTab;
    label: string;
    shortLabel: string;
    icon: typeof BookOpen;
    blurb: string;
    samplePack: HydratedPack;
  }> = [
    {
      id: "visual",
      label: "Visual Maps",
      shortLabel: "Visuals",
      icon: Layers,
      blurb:
        "Every reading gets an interactive breakdown built for its subject: concept maps, side-by-side thinker comparisons, biological or systems steppers, or live graphs when there is math.",
      samplePack: historyPack,
    },
    {
      id: "guide",
      label: "Cited Guides",
      shortLabel: "Guides",
      icon: BookOpen,
      blurb:
        "Start with a short-on-time reading roadmap, verbatim quotes, and clickable source citations. Flip to Condensed Cheat Sheet mode right before an exam or export your notes.",
      samplePack: historyPack,
    },
    {
      id: "teach",
      label: "Teach It Back",
      shortLabel: "Teach Back",
      icon: Mic,
      blurb:
        "Explain any concept out loud with your mic or in writing. AlignEd compares your words directly against your reading and pinpoints the exact nuance you missed.",
      samplePack: neuroPack,
    },
    {
      id: "audio",
      label: "Audio Seminar",
      shortLabel: "Audio",
      icon: Headphones,
      blurb:
        "Listen to two sharp hosts debate and unpack your reading at 1x to 1.5x speed with a clickable synchronized transcript. Click Play below to try it right now.",
      samplePack: neuroPack,
    },
    {
      id: "exam",
      label: "Practice Exam",
      shortLabel: "Practice",
      icon: ListChecks,
      blurb:
        "Commit to the key reasoning move step by step before seeing the answer, then write a short essay or debugging trace for transparent point-by-point rubric feedback.",
      samplePack: csPack,
    },
    {
      id: "cards",
      label: "Flashcards + Anki",
      shortLabel: "Flashcards",
      icon: Brain,
      blurb:
        "Flashcards, fill-in-the-blank prompts, and multiple-choice checks share one forgetting schedule that surfaces what you are about to forget. Export to Anki in one click.",
      samplePack: csPack,
    },
  ];

  const current = tools.find((t) => t.id === activeTool) ?? tools[0]!;

  return (
    <div className="space-y-6">
      {/* 6-Tool Selector Track (fits cleanly on desktop without clipping) */}
      <div className="alnd-trough flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-2xl p-1.5 lg:grid lg:grid-cols-6 lg:overflow-visible">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const active = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
                active
                  ? "alnd-pill-active"
                  : "text-[#4A5565] hover:text-[#0E131B]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#E04F26]" : ""}`} />
              <span className="sm:hidden">{tool.shortLabel}</span>
              <span className="hidden sm:inline">{tool.label}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Description + Jump Link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-[#4A5565]">{current.blurb}</p>
        <Link
          href={`/pack/${current.samplePack.slug}`}
          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#E04F26] hover:underline"
        >
          <span>Open full {current.samplePack.subject} example</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Interactive Stage */}
      <div className="alnd-plate overflow-hidden rounded-2xl p-4 sm:p-6">
        {activeTool === "visual" && historyPack.interactiveLabs[0] && (
          <InteractiveLabHost lab={historyPack.interactiveLabs[0]} compact />
        )}

        {activeTool === "guide" && (
          <div className="max-h-[470px] overflow-y-auto pr-1">
            <StudyGuideView pack={historyPack} />
          </div>
        )}

        {activeTool === "teach" && (
          <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="space-y-3 rounded-2xl border border-[#0E131B]/10 bg-[#F3F5F8] p-4">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="font-semibold text-[#E04F26]">Concept: NMDA Coincidence &amp; LTP</span>
                <span className="text-[#667385]">Neuroscience example</span>
              </div>
              <div className="rounded-xl border border-[#0E131B]/10 bg-white p-3.5 text-xs leading-relaxed text-[#0E131B]">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#667385]">
                  Student explanation (spoken or typed):
                </p>
                <p className="mt-1.5">
                  &ldquo;When glutamate hits a synapse repeatedly, NMDA receptors open up and let
                  calcium into the cell, which strengthens the connection for long-term memory.&rdquo;
                </p>
              </div>
              <Link
                href={`/pack/${neuroPack.slug}`}
                className="alnd-keycap-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Try Teach It Back live</span>
              </Link>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#0E131B]/10 bg-white p-4">
              <div className="flex items-center justify-between border-b border-[#0E131B]/10 pb-2.5">
                <span className="font-display text-sm font-bold text-[#0E131B]">
                  Solid core intuition, missing the Mg2+ gate and AMPA mechanism
                </span>
                <span className="font-display text-lg font-bold text-[#E04F26]">74%</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-2.5 text-emerald-950">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Nailed:</strong> Glutamate triggers NMDA-mediated Ca2+ influx that strengthens the synapse.
                  </span>
                </div>
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-amber-950">
                  <strong>Missed [§4]:</strong> Mention why NMDA does not open at rest (extracellular Mg2+ plugs the pore until AMPA depolarization expels it) and how CaMKII inserts extra AMPA receptors.
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTool === "audio" && (
          <AudioBriefingView
            packSlug={neuroPack.slug}
            initialAudio={neuroPack.audioBriefing}
            compact
          />
        )}

        {activeTool === "exam" && csPack.problemSet && (
          <div className="max-h-[470px] overflow-y-auto pr-1">
            <ProblemSetView
              data={{
                instructions: csPack.problemSet.instructions,
                problems: csPack.problemSet.problems.slice(0, 1),
              }}
              packSlug={csPack.slug}
            />
          </div>
        )}

        {activeTool === "cards" && (
          <ReviewDeckView
            items={[
              ...historyPack.reviewItems.slice(0, 2),
              ...neuroPack.reviewItems.slice(0, 2),
              ...csPack.reviewItems.slice(0, 2),
            ]}
            enableKeyboardShortcuts={false}
          />
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Brain,
  Check,
  FileText,
  GitFork,
  Headphones,
  Layers,
  ListChecks,
  Loader2,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Send,
  Share2,
  X,
} from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import type { SessionUser } from "@/server/auth";
import { getInteractiveVisualLabel } from "@/lib/schemas/labs";
import { InteractiveLabHost } from "@/components/labs/InteractiveLabHost";
import { StudyGuideView } from "@/components/StudyGuideView";
import { ProblemSetView } from "@/components/ProblemSetView";
import { ReviewDeckView } from "@/components/ReviewDeckView";
import { FeynmanCoachView } from "@/components/FeynmanCoachView";
import { AudioBriefingView } from "@/components/AudioBriefingView";
import { MathMarkdown } from "@/components/MathMarkdown";
import { byokHeaders } from "@/lib/byok";
import type { FsrsState } from "@/lib/fsrs";

type PackTab = "guide" | "visual" | "cards" | "exam" | "teach" | "audio" | "sources";

export function PackViewerClient({
  pack,
  user,
  sharedBanner = null,
}: {
  pack: HydratedPack;
  user: SessionUser | null;
  sharedBanner?: {
    token: string;
    permission: "view" | "interact" | "fork";
    viewsCount: number;
  } | null;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PackTab>("guide");
  const [highlightedChunk, setHighlightedChunk] = useState<number | null>(null);
  const [sourceQuery, setSourceQuery] = useState("");
  const [conceptFilter, setConceptFilter] = useState<string | null>(null);
  const [teachConcept, setTeachConcept] = useState<string | null>(null);
  const [fsrsOverrides, setFsrsOverrides] = useState<Record<string, FsrsState>>({});

  // Share & fork
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [forking, setForking] = useState(false);

  // Quick slide-over Tutor
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorMode, setTutorMode] = useState<"direct" | "socratic" | "quiz">("direct");
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === "sources" && highlightedChunk !== null) {
      const el = document.getElementById(`source-chunk-${highlightedChunk}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeTab, highlightedChunk]);

  const jumpToCitation = (chunkIndex: number) => {
    setHighlightedChunk(chunkIndex);
    setActiveTab("sources");
  };

  const mergedReviewItems = useMemo(() => {
    return pack.reviewItems.map((item) => {
      const ov = fsrsOverrides[item.id];
      if (!ov) return item;
      return {
        ...item,
        fsrs: {
          phase: ov.phase,
          stability: ov.stability,
          difficulty: ov.difficulty,
          elapsedDays: ov.elapsedDays,
          scheduledDays: ov.scheduledDays,
          reps: ov.reps,
          lapses: ov.lapses,
          dueAt: ov.dueAt.toISOString(),
          lastReviewedAt: ov.lastReviewedAt ? ov.lastReviewedAt.toISOString() : null,
        },
      };
    });
  }, [pack.reviewItems, fsrsOverrides]);

  const filteredChunks = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    if (!q) return pack.sourceChunks;
    return pack.sourceChunks.filter(
      (c) =>
        c.heading.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q),
    );
  }, [pack.sourceChunks, sourceQuery]);

  const handleCreateShare = async () => {
    if (!user) {
      router.push(`/signin?returnTo=${encodeURIComponent(`/pack/${pack.slug}`)}`);
      return;
    }
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packId: pack.id, permission: "fork" }),
    });
    const data = (await res.json()) as { url?: string };
    if (res.ok && data.url) {
      setShareUrl(data.url);
      try {
        await navigator.clipboard.writeText(data.url);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      } catch {
        // clipboard optional
      }
    }
  };

  const handleForkShared = async () => {
    if (!sharedBanner) return;
    if (!user) {
      router.push(`/signin?returnTo=${encodeURIComponent(`/s/${sharedBanner.token}`)}`);
      return;
    }
    setForking(true);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(sharedBanner.token)}/fork`, {
        method: "POST",
      });
      const data = (await res.json()) as { slug?: string };
      if (res.ok && data.slug) router.push(`/pack/${data.slug}`);
    } finally {
      setForking(false);
    }
  };

  const handleSendTutor = async (override?: string) => {
    const content = (override ?? chatInput).trim();
    if (!content || chatLoading) return;
    const nextHistory = [...chatMessages, { role: "user" as const, content }];
    setChatMessages([...nextHistory, { role: "assistant", content: "" }]);
    setChatInput("");
    setChatError(null);
    setChatLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          packSlug: pack.slug,
          scope: "pack",
          mode: tutorMode,
          messages: nextHistory,
        }),
      });
      if (!res.ok || !res.body) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || "Could not answer right now.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accum = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accum += decoder.decode(value, { stream: true });
        setChatMessages([...nextHistory, { role: "assistant", content: accum }]);
      }
    } catch (err) {
      setChatMessages(nextHistory);
      setChatError(err instanceof Error ? err.message : "Tutor stream failed.");
    } finally {
      setChatLoading(false);
    }
  };

  const primaryVisualLabel = pack.interactiveLabs[0]
    ? getInteractiveVisualLabel(pack.interactiveLabs[0].type)
    : "Visual Map";

  const tabs: Array<{
    id: PackTab;
    label: string;
    shortLabel: string;
    icon: typeof BookOpen;
    show: boolean;
  }> = [
    { id: "guide", label: "Study Guide", shortLabel: "Guide", icon: BookOpen, show: Boolean(pack.studyGuide) },
    { id: "visual", label: primaryVisualLabel, shortLabel: "Visual", icon: Layers, show: pack.interactiveLabs.length > 0 },
    { id: "cards", label: `Flashcards (${pack.reviewItems.length})`, shortLabel: "Cards", icon: Brain, show: pack.reviewItems.length > 0 },
    { id: "exam", label: "Practice Exam", shortLabel: "Practice", icon: ListChecks, show: Boolean(pack.problemSet) },
    { id: "teach", label: "Teach It Back", shortLabel: "Teach Back", icon: Mic, show: true },
    { id: "audio", label: "Audio Seminar", shortLabel: "Audio", icon: Headphones, show: true },
    { id: "sources", label: `Sources (${pack.sourceChunks.length})`, shortLabel: "Sources", icon: FileText, show: true },
  ];

  return (
    <div className="flex flex-col">
      {/* Shared Link Banner */}
      {sharedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E04F26]/25 bg-[#E04F26]/10 px-4 py-2.5 text-xs sm:px-6">
          <span>
            Shared study kit ({sharedBanner.viewsCount} views): interact freely with every tool or
            save a copy to your library.
          </span>
          {sharedBanner.permission === "fork" && (
            <button
              type="button"
              disabled={forking}
              onClick={() => void handleForkShared()}
              className="alnd-keycap-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold"
            >
              {forking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitFork className="h-3.5 w-3.5" />}
              Save copy to library
            </button>
          )}
        </div>
      )}

      {/* Clear Example Banner when viewing a public example kit */}
      {pack.isFlagship && (
        <div className="flex items-center justify-between gap-2 border-b border-current/10 bg-[#0E131B]/[0.04] px-4 py-2 text-xs dark:bg-white/[0.04] sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 whitespace-nowrap rounded-md bg-[#E04F26]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E04F26]">
              Example
            </span>
            <span className="truncate opacity-80">
              Sample {pack.subject} kit.
              <span className="hidden sm:inline"> Drop your own PDF or notes anytime.</span>
            </span>
          </div>
          <Link
            href="/create"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-[#E04F26] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="sm:hidden">Use my own</span>
            <span className="hidden sm:inline">Use my own material</span>
          </Link>
        </div>
      )}

      {/* Guest Save Banner when signed out on a newly generated personal kit */}
      {!pack.isFlagship && !user && !sharedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-600/25 bg-emerald-500/10 px-4 py-2 text-xs sm:px-6">
          <span>
            Built from your material. Sign in free to organize kits into course folders and track long-term progress.
          </span>
          <Link
            href={`/signin?returnTo=${encodeURIComponent(`/pack/${pack.slug}`)}`}
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Sign in to save permanently
          </Link>
        </div>
      )}

      {/* Pack Header Bar */}
      <div className="border-b border-current/10 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="font-semibold text-[#E04F26]">{pack.subject}</span>
              <span className="opacity-40">/</span>
              <span className="opacity-70">{pack.difficulty}</span>
            </div>
            <h1 className="font-display mt-1 text-xl font-bold leading-snug sm:text-2xl">
              {pack.title}
            </h1>
            {pack.subtitle && (
              <p className="mt-1 max-w-2xl text-xs leading-relaxed opacity-75 sm:text-sm">
                {pack.subtitle}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCreateShare()}
              className="alnd-keycap-secondary inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
            >
              {shareCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span>{shareCopied ? "Copied link" : "Share"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTutorOpen(true)}
              className="alnd-keycap-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Ask AI Tutor</span>
            </button>
          </div>
        </div>
      </div>

      {shareUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-600/25 bg-emerald-500/10 px-4 py-2 font-mono text-xs sm:px-6">
          <span className="truncate">Share link: {shareUrl}</span>
          <button
            type="button"
            onClick={() => setShareUrl(null)}
            className="font-semibold opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
        {/* Clean 7-Mode Tab Bar (compact on mobile so Teach Back peeks as scroll cue) */}
        <div className="relative">
          <div className="alnd-trough flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-2xl p-1.5 pr-8 sm:pr-1.5">
            {tabs
              .filter((t) => t.show)
              .map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition sm:px-3 ${
                      active ? "alnd-pill-active font-semibold" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#E04F26]" : ""}`} />
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
          </div>
          <div className="pointer-events-none absolute inset-y-1.5 right-1.5 w-8 rounded-r-xl bg-gradient-to-l from-[#E4E9F0] to-transparent dark:from-[#121822] sm:hidden" />
        </div>

        <div className="mt-6">
          {activeTab === "guide" && (
            <StudyGuideView
              pack={pack}
              onCitationClick={jumpToCitation}
              onConceptPractice={(key) => {
                setConceptFilter(key);
                setActiveTab("cards");
              }}
              onConceptTeachBack={(label) => {
                setTeachConcept(label);
                setActiveTab("teach");
              }}
            />
          )}

          {activeTab === "visual" && pack.interactiveLabs.length > 0 && (
            <div className="space-y-8">
              {pack.interactiveLabs.map((lab, idx) => (
                <InteractiveLabHost key={idx} lab={lab} />
              ))}
            </div>
          )}

          {activeTab === "cards" && (
            <ReviewDeckView
              items={mergedReviewItems}
              conceptFilter={conceptFilter}
              enableKeyboardShortcuts={!tutorOpen}
              onClearFilter={() => setConceptFilter(null)}
              onReviewRecorded={(itemId, next) => {
                setFsrsOverrides((prev) => ({ ...prev, [itemId]: next }));
              }}
            />
          )}

          {activeTab === "exam" && pack.problemSet && (
            <ProblemSetView
              data={pack.problemSet}
              packSlug={pack.slug}
              onCitationClick={jumpToCitation}
            />
          )}

          {activeTab === "teach" && (
            <FeynmanCoachView
              packSlug={pack.slug}
              concepts={pack.studyGuide?.keyConcepts ?? []}
              initialConceptLabel={teachConcept}
              onCitationClick={jumpToCitation}
            />
          )}

          {activeTab === "audio" && (
            <AudioBriefingView packSlug={pack.slug} initialAudio={pack.audioBriefing} />
          )}

          {activeTab === "sources" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={sourceQuery}
                    onChange={(e) => setSourceQuery(e.target.value)}
                    placeholder="Filter source passages..."
                    className="h-10 w-full rounded-xl border border-current/15 bg-white/75 pl-9 pr-3 text-xs outline-none focus:border-[#E04F26] dark:bg-white/[0.04]"
                  />
                </div>
                {highlightedChunk !== null && (
                  <button
                    type="button"
                    onClick={() => setHighlightedChunk(null)}
                    className="alnd-keycap-secondary inline-flex h-9 items-center gap-1.5 rounded-xl px-3 font-mono text-[11px] font-semibold text-[#E04F26]"
                  >
                    Cited passage [§{highlightedChunk + 1}] ×
                  </button>
                )}
              </div>

              <div className="alnd-plate divide-y divide-current/10 overflow-hidden rounded-2xl">
                {filteredChunks.map((chunk) => {
                  const isHit = highlightedChunk === chunk.chunkIndex;
                  return (
                    <div
                      key={chunk.id}
                      id={`source-chunk-${chunk.chunkIndex}`}
                      className={`p-4 transition sm:px-5 ${
                        isHit ? "bg-[#E04F26]/10 ring-1 ring-inset ring-[#E04F26]/45" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-semibold text-[#E04F26]">
                          [§{chunk.chunkIndex + 1}] {chunk.heading}
                        </span>
                        <span className="opacity-65">Page {chunk.pageNumber}</span>
                      </div>
                      <p className="mt-2 max-w-[68ch] text-sm leading-relaxed opacity-90">
                        {chunk.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Slide-Over AI Tutor Drawer */}
      {tutorOpen && (
        <>
          <button
            type="button"
            aria-label="Close tutor"
            onClick={() => setTutorOpen(false)}
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Study AI Tutor"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-current/12 bg-[#F3F5F8] text-[#0E131B] shadow-2xl dark:bg-[#0B0F15] dark:text-[#F1F5F9]"
          >
            <div className="flex h-15 items-center justify-between border-b border-current/10 px-5">
              <span className="font-display text-sm font-bold">Ask AI About This Reading</span>
              <button
                type="button"
                aria-label="Close tutor"
                onClick={() => setTutorOpen(false)}
                className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-current/10 px-5 py-2.5 text-xs">
              <span className="font-medium opacity-70">Mode</span>
              <div className="alnd-trough inline-flex rounded-xl p-1 text-[11px]">
                {(
                  [
                    { id: "direct", label: "Cited Q&A" },
                    { id: "socratic", label: "Hints" },
                    { id: "quiz", label: "Quiz Me" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTutorMode(m.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      tutorMode === m.id ? "alnd-pill-active" : "opacity-70"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
              {chatMessages.length === 0 && (
                <div className="space-y-3 text-xs">
                  <p className="leading-relaxed opacity-80">
                    Answers stay grounded in <strong>{pack.title}</strong> with clickable citations back to your reading.
                  </p>
                  <div className="space-y-2">
                    {[
                      "Summarize the 3 biggest takeaways I am most likely to be tested on.",
                      "Quiz me on the single hardest concept here and grade my answer.",
                      "What is a common misconception students have about this reading?",
                    ].map((q, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void handleSendTutor(q)}
                        className="alnd-keycap-secondary block w-full rounded-xl px-3.5 py-2.5 text-left leading-snug"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chatMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "ml-8 bg-[#E04F26] text-white"
                      : "alnd-plate mr-4"
                  }`}
                >
                  <MathMarkdown
                    content={m.content || "..."}
                    onCitationClick={(ci) => {
                      setTutorOpen(false);
                      jumpToCitation(ci);
                    }}
                  />
                </div>
              ))}
              {chatError && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  {chatError}
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendTutor();
              }}
              className="flex gap-2 border-t border-current/10 p-4"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question about this reading..."
                className="h-11 min-w-0 flex-1 rounded-xl border border-current/15 bg-white/80 px-3.5 text-sm outline-none focus:border-[#E04F26] dark:bg-black/30"
              />
              <button
                type="submit"
                disabled={chatLoading}
                aria-label="Send message"
                className="alnd-keycap-primary flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-50"
              >
                {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </aside>
        </>
      )}
    </div>
  );
}

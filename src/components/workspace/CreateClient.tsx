"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Headphones,
  Link2,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import type { SessionUser } from "@/server/auth";
import type { LibraryFolderSummary, LibrarySourceSummary } from "@/server/packs";
import { extractPdfInBrowser } from "@/lib/clientPdf";
import { byokHeaders } from "@/lib/byok";

const QUICK_SAMPLES = [
  {
    label: "History: 1798 Cairo",
    title: "Napoleon's 1798 Proclamation & Al-Jabarti",
    text: `In July 1798, Napoleon Bonaparte's French expedition landed at Alexandria and marched on Cairo. To win local consent, Napoleon distributed an Arabic proclamation declaring that the French were sincere friends of Islam who had come solely to liberate Egypt from Mamluk tyranny. Egyptian historian and jurist Abd al-Rahman al-Jabarti preserved the full text in his chronicle and dismantled it sentence by sentence, mocking its clumsy Arabic grammar and exposing its political hypocrisy. Al-Jabarti argued that French slogans of equality contradicted social order and called the occupiers materialists who invoked religious language purely as an instrument of imperial conquest. At the same time, he sharply criticized Mamluk negligence in leaving ports and fortifications unprepared.`,
  },
  {
    label: "Neuroscience: Synapses",
    title: "Synaptic Transmission & NMDA Plasticity",
    text: `When an action potential reaches the presynaptic axon terminal, depolarization opens voltage-gated Ca2+ channels. Extracellular calcium rushes into the terminal and binds synaptotagmin, catalyzing SNARE complex zippering and vesicle exocytosis of glutamate into the synaptic cleft. Glutamate activates postsynaptic AMPA receptors to produce fast Na+-driven EPSPs. Long-Term Potentiation (LTP) requires the NMDA receptor acting as a coincidence detector: opening NMDA demands both presynaptic glutamate binding AND strong postsynaptic depolarization to expel the Mg2+ ion plugging the pore. Once unblocked, postsynaptic Ca2+ enters the spine and activates CaMKII kinase, which inserts additional AMPA receptors into the membrane so future signals evoke larger responses.`,
  },
  {
    label: "CS: Virtual Memory",
    title: "Virtual Memory, Page Tables & TLBs",
    text: `Virtual memory gives each process an isolated address space divided into fixed 4 KB pages (12-bit page offset). Because a flat page table for a 48-bit virtual address space would require 512 GB per process, x86-64 uses a 4-level radix tree where each level holds 512 8-byte entries (9 index bits per level) and unmapped branches allocate zero child tables. To avoid four extra memory lookups per instruction, the CPU caches recent translations in the hardware TLB (Translation Lookaside Buffer), hitting on roughly 99% of accesses. On a TLB miss, the hardware page walker traverses RAM tables; only when Present = 0 or a write hits a read-only Copy-on-Write page does the CPU trap into the OS kernel with a page fault.`,
  },
] as const;

export function CreateClient({
  user,
  folders,
  sources,
  initialSelectedSourceIds = [],
}: {
  user: SessionUser | null;
  folders: LibraryFolderSummary[];
  sources: LibrarySourceSummary[];
  initialSelectedSourceIds?: string[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState<"paste" | "pdf" | "url" | "sources">(
    initialSelectedSourceIds.length > 0 && user ? "sources" : "paste",
  );
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [extractFigures, setExtractFigures] = useState(true);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>(initialSelectedSourceIds);
  const [folderId, setFolderId] = useState<string>(folders[0]?.id ?? "");

  // Deep customization controls
  const [guideStyle, setGuideStyle] = useState<"full" | "condensed" | "exam">("full");
  const [visualPreference, setVisualPreference] = useState<
    "auto" | "concept_map" | "comparison_matrix" | "process_stepper" | "quantitative"
  >("auto");
  const [cardCount, setCardCount] = useState<number>(12);
  const [difficulty, setDifficulty] = useState<"Foundations" | "Intermediate" | "Advanced">(
    "Intermediate",
  );
  const [includeAudio, setIncludeAudio] = useState(true);
  const [focusPrompt, setFocusPrompt] = useState("");

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  const toggleSource = (id: string) => {
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);

    try {
      let pages: Array<{ pageNumber: number; text: string }> = [];
      let figures: Array<{
        pageNumber: number;
        label: string;
        caption: string;
        bboxJson: unknown;
        dataUrl: string;
      }> = [];

      if (kind === "paste") {
        if (text.trim().length < 60) {
          throw new Error("Paste at least one short paragraph (60+ characters) or tap a sample snippet above.");
        }
        setProgress("Step 1/3: Indexing reading passages...");
        pages = [{ pageNumber: 1, text: text.trim() }];
      } else if (kind === "pdf") {
        if (!pdfFile) throw new Error("Choose a PDF file first.");
        const extracted = await extractPdfInBrowser(pdfFile, {
          extractFigures,
          onProgress: (m) => setProgress(m),
        });
        if (extracted.pages.length === 0) {
          throw new Error("No selectable text found in that PDF. Try pasting key passages instead.");
        }
        pages = extracted.pages;
        figures = extracted.figures;
        setProgress(
          `Step 2/3: Extracted ${pages.length} pages. Generating your study kit...`,
        );
      } else if (kind === "url") {
        setProgress("Step 1/3: Fetching public article and indexing passages...");
      } else if (kind === "sources") {
        if (selectedSourceIds.length === 0) {
          throw new Error("Select at least one document from your library.");
        }
        setProgress("Step 1/3: Synthesizing selected library documents...");
      }

      const finalTitle =
        title.trim() ||
        (kind === "pdf" && pdfFile
          ? pdfFile.name.replace(/\.pdf$/i, "")
          : kind === "sources"
            ? "Combined Study Kit"
            : "Custom Study Kit");

      setProgress("Step 2/3: Building study guide, visual map, practice exam, flashcards & audio...");

      const res = await fetch("/api/packs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          title: finalTitle,
          folderId: user && folderId ? folderId : null,
          kind,
          pages: kind === "paste" || kind === "pdf" ? pages : undefined,
          url: kind === "url" ? url.trim() : undefined,
          sourceIds: kind === "sources" ? selectedSourceIds : undefined,
          figures: figures.length > 0 ? figures : undefined,
          guideStyle,
          visualPreference,
          cardCount,
          difficulty,
          includeAudio,
          focusPrompt: focusPrompt.trim() || undefined,
        }),
      });

      const data = (await res.json()) as { slug?: string; error?: string };
      if (!res.ok || !data.slug) {
        throw new Error(data.error || "Could not build study kit.");
      }

      setProgress("Step 3/3: Opening your study kit...");
      router.push(`/pack/${data.slug}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
      setGenerating(false);
      setProgress("");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Create a Study Kit</h1>
        <p className="mt-1 text-sm opacity-75">
          Bring anything you want to learn: textbook PDFs, lecture slides, papers, history sources, or technical docs.
          {!user && " Your first 2 kits run right away with no sign-up."}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {/* Panel 1: Source Input */}
        <div className="alnd-plate space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-sm font-bold">1. What are you studying?</h2>
            <div
              className={`alnd-trough grid w-full items-center gap-1 rounded-xl p-1 text-xs sm:inline-flex sm:w-auto ${
                user && sources.length > 0 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
              }`}
            >
              {(
                [
                  { id: "paste", label: "Paste Notes", shortLabel: "Notes", icon: FileText },
                  { id: "pdf", label: "Upload PDF", shortLabel: "PDF", icon: Upload },
                  { id: "url", label: "Web Link", shortLabel: "Link", icon: Link2 },
                  ...(user && sources.length > 0
                    ? [
                        {
                          id: "sources" as const,
                          label: `My Library (${sources.length})`,
                          shortLabel: `Library (${sources.length})`,
                          icon: Sparkles,
                        },
                      ]
                    : []),
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setKind(t.id)}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-semibold transition sm:px-3 ${
                      kind === t.id ? "alnd-pill-active" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#E04F26]" />
                    <span className="sm:hidden">{t.shortLabel}</span>
                    <span className="hidden sm:inline">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={user && folders.length > 0 ? "grid gap-3 sm:grid-cols-2" : "block"}>
            <div>
              <label className="mb-1.5 block text-xs font-semibold opacity-75">Title</label>
              <input
                type="text"
                required={kind !== "pdf"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 6: Synaptic Plasticity, Constitutional Law Ch. 4..."
                className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
              />
            </div>
            {user && folders.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold opacity-75">
                  Save to course folder
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-current/15 bg-white px-3 text-sm text-[#0E131B] outline-none dark:bg-[#131A26] dark:text-[#F1F5F9]"
                >
                  <option value="">No folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {kind === "paste" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="opacity-65">No notes handy? Load a sample:</span>
                {QUICK_SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setTitle(s.title);
                      setText(s.text);
                    }}
                    className="rounded-lg border border-current/15 px-2.5 py-1 font-medium transition hover:border-[#E04F26] hover:text-[#E04F26]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={7}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste a chapter excerpt, lecture transcript, reading notes, case brief, or article..."
                className="w-full rounded-xl border border-current/15 bg-black/[0.02] p-3.5 text-sm leading-relaxed shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.06)] outline-none focus:border-[#E04F26] dark:bg-black/25"
              />
            </div>
          )}

          {kind === "pdf" && (
            <div className="space-y-3 rounded-2xl border-2 border-dashed border-current/20 bg-black/[0.02] p-5 dark:bg-black/25">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs"
              />
              <p className="text-xs leading-relaxed opacity-70">
                Extracted locally right in your browser so large textbook chapters and slide decks stay fast.
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={extractFigures}
                  onChange={(e) => setExtractFigures(e.target.checked)}
                  className="h-4 w-4 accent-[#E04F26]"
                />
                Auto-crop diagrams and figures from PDF pages
              </label>
            </div>
          )}

          {kind === "url" && (
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://en.wikipedia.org/wiki/... or any public reading URL"
              className="h-11 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
            />
          )}

          {kind === "sources" && (
            <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-current/12 p-3">
              {sources.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-xs hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                >
                  <span className="flex items-center gap-2.5 truncate font-medium">
                    <input
                      type="checkbox"
                      checked={selectedSourceIds.includes(s.id)}
                      onChange={() => toggleSource(s.id)}
                      className="h-4 w-4 accent-[#E04F26]"
                    />
                    <span className="truncate">{s.title}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] opacity-60">
                    {s.pageCount}p
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Panel 2: Customize Study Kit Output */}
        <div className="alnd-plate space-y-5 rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-sm font-bold">2. Tailor your study tools</h2>

          {/* Study Guide Style */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold opacity-75">Study guide style</label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(
                [
                  {
                    id: "full",
                    title: "Full Study Guide",
                    desc: "Overview, short-on-time roadmap, quotes, and deep cited sections.",
                  },
                  {
                    id: "condensed",
                    title: "Condensed Cheat Sheet",
                    desc: "Zero fluff. Dense reference rules, mechanisms, and exam watchouts.",
                  },
                  {
                    id: "exam",
                    title: "Exam Cram Brief",
                    desc: "Focused relentlessly on testable distinctions and likely traps.",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGuideStyle(opt.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    guideStyle === opt.id
                      ? "border-[#E04F26] bg-[#E04F26]/10"
                      : "border-current/12 hover:border-current/25"
                  }`}
                >
                  <div className="font-display text-xs font-bold">{opt.title}</div>
                  <div className="mt-1 text-[11px] leading-snug opacity-75">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold opacity-75">
                Interactive visual
              </label>
              <select
                value={visualPreference}
                onChange={(e) =>
                  setVisualPreference(e.target.value as typeof visualPreference)
                }
                className="h-10 w-full rounded-xl border border-current/15 bg-white px-3 text-xs text-[#0E131B] outline-none dark:bg-[#131A26] dark:text-[#F1F5F9]"
              >
                <option value="auto">Auto-pick best for subject</option>
                <option value="concept_map">Concept &amp; Connection Map</option>
                <option value="comparison_matrix">Side-by-Side Comparison</option>
                <option value="process_stepper">Timeline / Step Walkthrough</option>
                <option value="quantitative">Quantitative Graph / Model</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold opacity-75">
                Flashcards &amp; quiz count
              </label>
              <div className="alnd-trough grid grid-cols-3 gap-1 rounded-xl p-1 text-xs">
                {[8, 12, 18].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCardCount(n)}
                    className={`h-8 rounded-lg font-mono font-semibold ${
                      cardCount === n ? "alnd-pill-active" : "opacity-70"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold opacity-75">Depth</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                className="h-10 w-full rounded-xl border border-current/15 bg-white px-3 text-xs text-[#0E131B] outline-none dark:bg-[#131A26] dark:text-[#F1F5F9]"
              >
                <option value="Foundations">Foundations</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced / Exam-level</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={includeAudio}
                onChange={(e) => setIncludeAudio(e.target.checked)}
                className="h-4 w-4 accent-[#E04F26]"
              />
              <Headphones className="h-3.5 w-3.5 text-[#E04F26]" />
              <span>Include 2-Host Audio Study Seminar</span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold opacity-75">
              Optional focus note
            </label>
            <input
              type="text"
              value={focusPrompt}
              onChange={(e) => setFocusPrompt(e.target.value)}
              placeholder="e.g. Focus on contrasting the two authors for Friday's midterm essay..."
              className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-xs outline-none focus:border-[#E04F26]"
            />
          </div>
        </div>

        {progress && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-[#E04F26]/35 bg-[#E04F26]/10 px-4 py-3 font-mono text-xs text-[#E04F26]">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span>{progress}</span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs opacity-70">
            Generates Study Guide, Visual Breakdown, Practice Exam, Flashcards, Teach-It-Back, and Audio Seminar.
          </p>
          <button
            type="submit"
            disabled={generating}
            className="alnd-keycap-primary inline-flex h-12 items-center gap-2 rounded-xl px-6 text-sm font-semibold disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{generating ? "Building Study Kit..." : "Build Study Kit"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

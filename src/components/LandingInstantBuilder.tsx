"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { extractPdfInBrowser } from "@/lib/clientPdf";
import { byokHeaders } from "@/lib/byok";

const SAMPLE_SNIPPETS = [
  {
    chip: "History",
    title: "Napoleon in Cairo & Al-Jabarti (1798)",
    text: `In July 1798, Napoleon Bonaparte landed at Alexandria and distributed an Arabic proclamation claiming friendship with Islam and liberation from Mamluk rule. Egyptian chronicler Abd al-Rahman al-Jabarti dismantled the proclamation line by line, mocking its clumsy Arabic and exposing revolutionary slogans of equality as cynical cover for materialist conquest. At the same time, he criticized Mamluk negligence in leaving fortifications unprepared. Decades later, Tanzimat reformers centralized taxes and courts to match European power, while Muhammad Iqbal argued in 1912 that revival required inner moral renewal rather than blind imitation.`,
  },
  {
    chip: "Neuroscience",
    title: "Synaptic Transmission & Memory LTP",
    text: `When an action potential reaches the presynaptic axon terminal, voltage-gated Ca2+ channels open and calcium binds synaptotagmin, triggering SNARE-mediated vesicle fusion and glutamate release. Glutamate binds postsynaptic AMPA receptors to produce fast Na+-driven EPSPs. Long-Term Potentiation (LTP) depends on the NMDA receptor acting as a coincidence detector: opening NMDA requires both presynaptic glutamate AND strong postsynaptic depolarization to expel the Mg2+ pore plug. Postsynaptic Ca2+ then activates CaMKII, inserting additional AMPA receptors into the spine so future signals evoke stronger responses.`,
  },
  {
    chip: "CS Systems",
    title: "Virtual Memory, Page Tables & TLBs",
    text: `Virtual memory isolates processes by splitting addresses into a Virtual Page Number (VPN) and an unchanged 12-bit page offset for 4 KB pages. Instead of a 512 GB flat page table, x86-64 uses a 4-level radix tree (four 9-bit indices of 512 entries each) so unmapped regions allocate zero lower tables. The CPU caches recent translations in the hardware TLB (~99% hit rate in 1 cycle). A TLB miss walks the 4-level table in RAM; only when Present = 0 or a write hits a read-only Copy-on-Write page does the CPU raise a page-fault exception into the OS kernel.`,
  },
] as const;

export function LandingInstantBuilder() {
  const router = useRouter();
  const [kind, setKind] = useState<"paste" | "pdf" | "url">("paste");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [guideStyle, setGuideStyle] = useState<"full" | "condensed" | "exam">("full");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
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
          throw new Error("Paste a paragraph (60+ chars) or tap a sample chip above to test live.");
        }
        setStatus("Indexing passages and building your 6 study tools...");
        pages = [{ pageNumber: 1, text: text.trim() }];
      } else if (kind === "pdf") {
        if (!pdfFile) throw new Error("Choose a PDF file first.");
        const extracted = await extractPdfInBrowser(pdfFile, {
          extractFigures: true,
          onProgress: (m) => setStatus(m),
        });
        if (extracted.pages.length === 0) {
          throw new Error("No selectable text found in that PDF. Try pasting key passages instead.");
        }
        pages = extracted.pages;
        figures = extracted.figures;
        setStatus(`Extracted ${pages.length} pages. Building your study kit...`);
      } else {
        setStatus("Fetching article and building your study kit...");
      }

      const finalTitle =
        title.trim() ||
        (kind === "pdf" && pdfFile ? pdfFile.name.replace(/\.pdf$/i, "") : "My Study Kit");

      const res = await fetch("/api/packs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          title: finalTitle,
          kind,
          pages: kind === "url" ? undefined : pages,
          url: kind === "url" ? url.trim() : undefined,
          figures: figures.length > 0 ? figures : undefined,
          guideStyle,
          visualPreference: "auto",
          cardCount: 10,
          includeAudio: true,
        }),
      });

      const data = (await res.json()) as { slug?: string; error?: string };
      if (!res.ok || !data.slug) {
        throw new Error(data.error || "Could not generate your study kit.");
      }

      setStatus("Ready. Opening your study kit...");
      router.push(`/pack/${data.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
      setBusy(false);
      setStatus("");
    }
  };

  return (
    <div id="build-now" className="alnd-chassis">
      <div className="rounded-[13px] border border-[#0E131B]/10 bg-white p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] sm:p-5">
        {/* Source Type Switcher */}
        <div className="flex flex-col gap-2 border-b border-[#0E131B]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="alnd-trough grid w-full grid-cols-3 items-center gap-1 rounded-xl p-1 text-xs sm:inline-flex sm:w-auto">
            {(
              [
                { id: "paste", label: "Paste Notes", shortLabel: "Notes", icon: FileText },
                { id: "pdf", label: "Upload PDF", shortLabel: "PDF", icon: Upload },
                { id: "url", label: "Paste Link", shortLabel: "Link", icon: Link2 },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setKind(t.id);
                    setError(null);
                  }}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-semibold transition sm:px-3 ${
                    kind === t.id
                      ? "alnd-pill-active"
                      : "text-[#4A5565] hover:text-[#0E131B]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${kind === t.id ? "text-[#E04F26]" : ""}`} />
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#0D8A6A]">
            No login required
          </span>
        </div>

        <form onSubmit={(e) => void handleBuild(e)} className="mt-3.5 space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Topic or reading title (optional for PDFs)"
            className="h-10 w-full rounded-xl border border-[#0E131B]/14 bg-[#F8FAFC] px-3.5 text-sm text-[#0E131B] outline-none placeholder:text-[#667385] focus:border-[#E04F26] focus:bg-white"
          />

          {kind === "paste" && (
            <div className="space-y-2">
              <textarea
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste a chapter excerpt, lecture notes, research paper, case brief, or article from any subject..."
                className="w-full rounded-xl border border-[#0E131B]/14 bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#0E131B] shadow-[inset_0_1.5px_3px_rgba(14,19,27,0.05)] outline-none placeholder:text-[#667385] focus:border-[#E04F26] focus:bg-white"
              />
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4A5565]">
                <span>Try a live sample:</span>
                {SAMPLE_SNIPPETS.map((s) => (
                  <button
                    key={s.chip}
                    type="button"
                    onClick={() => {
                      setTitle(s.title);
                      setText(s.text);
                      setError(null);
                    }}
                    className="rounded-md border border-[#0E131B]/15 bg-[#F3F5F8] px-2 py-0.5 font-medium text-[#0E131B] transition hover:border-[#E04F26] hover:text-[#E04F26]"
                  >
                    {s.chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === "pdf" && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#0E131B]/20 bg-[#F8FAFC] px-4 py-7 text-center transition hover:border-[#E04F26]/60">
              <Upload className="h-6 w-6 text-[#E04F26]" />
              <span className="mt-2 text-xs font-semibold text-[#0E131B]">
                {pdfFile ? pdfFile.name : "Choose a PDF chapter, paper, or slide deck"}
              </span>
              <span className="mt-1 text-[11px] text-[#667385]">
                Extracted locally in your browser with automatic diagram cropping
              </span>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          )}

          {kind === "url" && (
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://... (Wikipedia, lecture notes, essay, or documentation)"
              className="h-11 w-full rounded-xl border border-[#0E131B]/14 bg-[#F8FAFC] px-3.5 text-sm text-[#0E131B] outline-none placeholder:text-[#667385] focus:border-[#E04F26] focus:bg-white"
            />
          )}

          {/* Output Style Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(
                [
                  { id: "full", label: "Full Study Kit" },
                  { id: "condensed", label: "Condensed Cheat Sheet" },
                  { id: "exam", label: "Exam Cram" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setGuideStyle(st.id)}
                  className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                    guideStyle === st.id
                      ? "border-[#E04F26] bg-[#E04F26]/10 text-[#E04F26]"
                      : "border-[#0E131B]/12 text-[#4A5565] hover:border-[#0E131B]/30"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {status && (
            <div className="flex items-center gap-2 rounded-xl border border-[#E04F26]/30 bg-[#E04F26]/10 px-3 py-2 font-mono text-[11px] text-[#E04F26]">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              <span>{status}</span>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="alnd-keycap-primary flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{busy ? "Building Your Study Kit..." : "Build My Study Kit"}</span>
          </button>

          <div className="flex items-center justify-between pt-0.5 text-[11px] text-[#667385]">
            <span>2 instant kits free, no sign-up needed</span>
            <Link
              href="/create"
              className="inline-flex items-center gap-1 font-semibold text-[#0E131B] hover:text-[#E04F26]"
            >
              <span>Full options</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

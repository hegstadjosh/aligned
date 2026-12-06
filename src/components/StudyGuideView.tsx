"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Download,
  FileText,
  Quote,
  Zap,
} from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import { MathMarkdown } from "@/components/MathMarkdown";

export function StudyGuideView({
  pack,
  onCitationClick,
  onConceptPractice,
  onConceptTeachBack,
}: {
  pack: HydratedPack;
  onCitationClick?: (chunkIndex: number) => void;
  onConceptPractice?: (conceptKey: string) => void;
  onConceptTeachBack?: (conceptLabel: string) => void;
}) {
  const [mode, setMode] = useState<"full" | "cheatsheet">("full");
  const guide = pack.studyGuide;
  if (!guide) return null;

  const downloadMarkdown = () => {
    const lines: string[] = [
      `# ${pack.title}`,
      `> ${pack.subject} (${pack.difficulty})`,
      "",
      "## Overview",
      guide.overview,
      "",
    ];

    if (guide.readingTriage && guide.readingTriage.length > 0) {
      lines.push("## Short on Time? Reading Roadmap");
      for (const t of guide.readingTriage) {
        lines.push(`- **${t.section}** (~${t.estMinutes} min): ${t.focus}`);
      }
      lines.push("");
    }

    if (guide.mustKnowQuotesOrRules && guide.mustKnowQuotesOrRules.length > 0) {
      lines.push("## Must-Know Quotes & Core Rules");
      for (const q of guide.mustKnowQuotesOrRules) {
        lines.push(`- "${q.text}" (${q.sourceRef}) - ${q.whyItMatters}`);
      }
      lines.push("");
    }

    lines.push("## Key Concepts");
    for (const kc of guide.keyConcepts) {
      lines.push(`- **${kc.label}**: ${kc.oneLine}`);
    }
    lines.push("");

    for (const sec of guide.sections) {
      lines.push(`## ${sec.heading}`);
      lines.push(sec.bodyMarkdown);
      lines.push("");
      lines.push(`**Takeaway:** ${sec.takeaway}`);
      if (sec.examTrap) {
        lines.push(`**Exam Watchout:** ${sec.examTrap}`);
      }
      lines.push("");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pack.slug}-study-guide.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Mode Toggle & Notes Export (single row even on mobile) */}
      <div className="flex items-center justify-between gap-2">
        <div className="alnd-trough inline-flex items-center gap-1 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setMode("full")}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition sm:px-3 ${
              mode === "full" ? "alnd-pill-active" : "opacity-75 hover:opacity-100"
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#E04F26]" />
            <span>Full Guide</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("cheatsheet")}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition sm:px-3 ${
              mode === "cheatsheet" ? "alnd-pill-active" : "opacity-75 hover:opacity-100"
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span className="sm:hidden">Cheat Sheet</span>
            <span className="hidden sm:inline">Condensed Cheat Sheet</span>
          </button>
        </div>

        <button
          type="button"
          onClick={downloadMarkdown}
          aria-label="Export notes"
          className="alnd-keycap-secondary inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export Notes</span>
        </button>
      </div>

      {mode === "cheatsheet" ? (
        <div className="space-y-5">
          {/* High-Density Cram Reference */}
          <div className="alnd-plate rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-current/10 pb-3">
              <h2 className="font-display text-base font-bold">One-Screen Reference Sheet</h2>
              <span className="font-mono text-[11px] text-[#E04F26]">Zero filler</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed opacity-90">{guide.overview}</p>

            <div className="mt-5 space-y-2">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider opacity-65">
                Core Takeaways &amp; Watchouts
              </h3>
              <div className="divide-y divide-current/10 rounded-xl border border-current/10 bg-black/[0.02] dark:bg-white/[0.02]">
                {guide.sections.map((sec) => (
                  <div key={sec.id} className="space-y-1.5 p-3.5">
                    <div className="font-display text-xs font-bold">{sec.heading}</div>
                    <p className="text-xs leading-relaxed opacity-90">
                      <MathMarkdown inline content={sec.takeaway} />
                    </p>
                    {sec.examTrap && (
                      <p className="flex items-start gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong>Watchout:</strong> {sec.examTrap}
                        </span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {guide.mustKnowQuotesOrRules && guide.mustKnowQuotesOrRules.length > 0 && (
              <div className="mt-5 space-y-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider opacity-65">
                  Must-Know Quotes &amp; Rules
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {guide.mustKnowQuotesOrRules.map((q, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-current/10 bg-black/[0.02] p-3 text-xs dark:bg-white/[0.03]"
                    >
                      <p className="font-medium leading-relaxed">&ldquo;{q.text}&rdquo;</p>
                      <p className="mt-1.5 font-mono text-[10px] text-[#E04F26]">{q.sourceRef}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overview + Key Concept Launchers */}
          <div className="alnd-plate rounded-2xl p-5 sm:p-6">
            <MathMarkdown
              content={guide.overview}
              onCitationClick={onCitationClick}
              className="max-w-[68ch] text-sm leading-relaxed opacity-90"
            />

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {guide.keyConcepts.map((kc) => (
                <div
                  key={kc.key}
                  className="rounded-xl border border-current/10 bg-black/[0.02] p-3.5 dark:bg-white/[0.03]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#E04F26]">
                      {kc.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {onConceptTeachBack && (
                        <button
                          type="button"
                          onClick={() => onConceptTeachBack(kc.label)}
                          className="rounded-md border border-current/12 px-2 py-0.5 font-mono text-[10px] font-semibold opacity-80 hover:border-[#E04F26] hover:text-[#E04F26]"
                        >
                          Teach back
                        </button>
                      )}
                      {onConceptPractice && (
                        <button
                          type="button"
                          onClick={() => onConceptPractice(kc.key)}
                          className="inline-flex items-center gap-0.5 rounded-md border border-current/12 px-2 py-0.5 font-mono text-[10px] font-semibold opacity-80 hover:border-[#E04F26] hover:text-[#E04F26]"
                        >
                          Cards <ArrowUpRight className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed opacity-85">
                    <MathMarkdown inline content={kc.oneLine} />
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Reading Triage ("Short on time?") */}
          {guide.readingTriage && guide.readingTriage.length > 0 && (
            <div className="alnd-plate rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-sm font-bold">
                  <Clock className="h-4 w-4 text-[#E04F26]" />
                  <span>Short on time? Where to focus first</span>
                </h2>
                <span className="font-mono text-[11px] opacity-65">
                  ~{guide.readingTriage.reduce((a, b) => a + b.estMinutes, 0)} min total
                </span>
              </div>
              <div className="mt-3.5 divide-y divide-current/10 overflow-hidden rounded-xl border border-current/10">
                {guide.readingTriage.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between gap-1.5 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">{row.section}: </span>
                      <span className="opacity-80">{row.focus}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#E04F26]">
                      {row.estMinutes} min
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Must-Know Quotes or Rules */}
          {guide.mustKnowQuotesOrRules && guide.mustKnowQuotesOrRules.length > 0 && (
            <div className="alnd-plate rounded-2xl p-5">
              <h2 className="font-display flex items-center gap-2 text-sm font-bold">
                <Quote className="h-4 w-4 text-[#E04F26]" />
                <span>Must-know quotes &amp; core rules</span>
              </h2>
              <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {guide.mustKnowQuotesOrRules.map((q, idx) => (
                  <blockquote
                    key={idx}
                    className="rounded-xl border-l-3 border-[#E04F26] bg-black/[0.025] p-3.5 text-xs dark:bg-white/[0.03]"
                  >
                    <p className="font-medium leading-relaxed">&ldquo;{q.text}&rdquo;</p>
                    <p className="mt-2 opacity-75">{q.whyItMatters}</p>
                    <footer className="mt-1.5 font-mono text-[10px] font-semibold text-[#E04F26]">
                      {q.sourceRef}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}

          {/* Extracted Source Figures */}
          {pack.figures.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-base font-bold">Extracted source figures</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {pack.figures.map((fig) => (
                  <figure key={fig.id} className="alnd-plate overflow-hidden rounded-2xl">
                    <img
                      src={fig.dataUrl}
                      alt={fig.label}
                      className="max-h-64 w-full bg-white object-contain p-3"
                    />
                    <figcaption className="border-t border-current/10 px-4 py-2.5 text-xs">
                      <span className="font-semibold">{fig.label}</span> (p. {fig.pageNumber})
                      {fig.caption && <span className="mt-0.5 block opacity-75">{fig.caption}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Cited Sections */}
          <div className="alnd-plate space-y-8 rounded-2xl p-5 sm:p-7">
            {guide.sections.map((sec) => (
              <section
                key={sec.id}
                className="space-y-2.5 border-b border-current/10 pb-7 last:border-b-0 last:pb-0"
              >
                <h2 className="font-display text-xl font-bold">{sec.heading}</h2>
                <MathMarkdown
                  content={sec.bodyMarkdown}
                  onCitationClick={onCitationClick}
                  className="max-w-[68ch] text-sm leading-relaxed opacity-90"
                />
                <div className="mt-3 rounded-xl border-l-3 border-[#E04F26] bg-[#E04F26]/[0.06] px-4 py-2.5 text-xs font-medium leading-relaxed">
                  <span className="font-mono font-semibold text-[#E04F26]">Key takeaway: </span>
                  <MathMarkdown inline content={sec.takeaway} />
                </div>
                {sec.examTrap && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                    <div>
                      <span className="font-semibold">Common exam trap: </span>
                      <span>{sec.examTrap}</span>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

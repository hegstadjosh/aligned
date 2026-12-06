import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  FolderOpen,
  Headphones,
  Layers,
  ListChecks,
  Mic,
  Share2,
  Terminal,
} from "lucide-react";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug, listFlagshipPacks, type HydratedPack } from "@/server/packs";
import { BrandMark } from "@/components/BrandMark";
import { LandingInstantBuilder } from "@/components/LandingInstantBuilder";
import { LandingToolkitShowcase } from "@/components/LandingToolkitShowcase";

export const dynamic = "force-dynamic";

function SubjectThumbnail({ slug }: { slug: string }) {
  if (slug === "ottoman-modernity-colonialism") {
    return (
      <svg viewBox="0 0 260 116" className="h-full w-full" aria-hidden="true">
        <rect width="260" height="116" fill="#0B0F16" />
        <rect x="18" y="20" width="68" height="76" rx="8" fill="#131D2B" stroke="#38BDF8" strokeWidth="1.2" />
        <rect x="96" y="20" width="68" height="76" rx="8" fill="#1B181E" stroke="#E04F26" strokeWidth="1.4" />
        <rect x="174" y="20" width="68" height="76" rx="8" fill="#12211E" stroke="#2DD4A0" strokeWidth="1.2" />
        <text x="52" y="42" fill="#38BDF8" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">1798</text>
        <text x="52" y="59" fill="#E2E8F0" fontSize="9.5" fontFamily="sans-serif" textAnchor="middle">Al-Jabarti</text>
        <text x="52" y="75" fill="#94A3B8" fontSize="8" fontFamily="monospace" textAnchor="middle">Chronicle</text>
        <text x="130" y="42" fill="#FFB49C" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">1839</text>
        <text x="130" y="59" fill="#E2E8F0" fontSize="9.5" fontFamily="sans-serif" textAnchor="middle">Tanzimat</text>
        <text x="130" y="75" fill="#94A3B8" fontSize="8" fontFamily="monospace" textAnchor="middle">Reforms</text>
        <text x="208" y="42" fill="#2DD4A0" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">1912</text>
        <text x="208" y="59" fill="#E2E8F0" fontSize="9.5" fontFamily="sans-serif" textAnchor="middle">Iqbal</text>
        <text x="208" y="75" fill="#94A3B8" fontSize="8" fontFamily="monospace" textAnchor="middle">Reckoning</text>
      </svg>
    );
  }

  if (slug === "synaptic-transmission-plasticity") {
    return (
      <svg viewBox="0 0 260 116" className="h-full w-full" aria-hidden="true">
        <rect width="260" height="116" fill="#0B0F16" />
        <path d="M 18 58 Q 62 58 84 42 Q 96 34 108 58 Q 96 82 84 74 Q 62 58 18 58" fill="#162235" stroke="#38BDF8" strokeWidth="1.6" />
        <circle cx="80" cy="52" r="5" fill="#F59E0B" />
        <circle cx="92" cy="64" r="4" fill="#F59E0B" />
        <circle cx="122" cy="50" r="3" fill="#E04F26" />
        <circle cx="126" cy="62" r="3" fill="#E04F26" />
        <circle cx="120" cy="70" r="2.5" fill="#E04F26" />
        <path d="M 142 30 Q 158 58 142 86 L 242 86 L 242 30 Z" fill="#112220" stroke="#2DD4A0" strokeWidth="1.6" />
        <rect x="140" y="44" width="14" height="8" rx="3" fill="#E04F26" />
        <rect x="140" y="64" width="14" height="8" rx="3" fill="#38BDF8" />
        <text x="195" y="53" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" textAnchor="middle">NMDA / AMPA</text>
        <text x="195" y="70" fill="#2DD4A0" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Ca2+ -&gt; LTP</text>
      </svg>
    );
  }

  if (slug === "virtual-memory-page-tables") {
    return (
      <svg viewBox="0 0 260 116" className="h-full w-full" aria-hidden="true">
        <rect width="260" height="116" fill="#0B0F16" />
        <rect x="16" y="24" width="56" height="28" rx="6" fill="#172030" stroke="#38BDF8" strokeWidth="1.3" />
        <text x="44" y="42" fill="#38BDF8" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">VPN</text>
        <rect x="76" y="24" width="44" height="28" rx="6" fill="#172030" stroke="#94A3B8" strokeWidth="1.1" />
        <text x="98" y="42" fill="#CBD5E1" fontSize="9" fontFamily="monospace" textAnchor="middle">12b</text>
        <path d="M 44 52 L 44 74 L 138 74" fill="none" stroke="#E04F26" strokeWidth="1.6" />
        <rect x="138" y="58" width="104" height="32" rx="7" fill="#1E1818" stroke="#E04F26" strokeWidth="1.3" />
        <text x="190" y="78" fill="#FFB49C" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">TLB / 4-Lvl PT</text>
        <rect x="138" y="24" width="104" height="24" rx="6" fill="#11221E" stroke="#2DD4A0" strokeWidth="1.2" />
        <text x="190" y="40" fill="#2DD4A0" fontSize="9.5" fontFamily="monospace" textAnchor="middle">PFN + Offset</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 116" className="h-full w-full" aria-hidden="true">
      <rect width="260" height="116" fill="#0B0F16" />
      <line x1="28" y1="96" x2="238" y2="96" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
      <line x1="28" y1="16" x2="28" y2="96" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
      <polygon points="28,24 122,58 28,58" fill="rgba(56,189,248,0.18)" />
      <polygon points="28,90 122,74 28,74" fill="rgba(45,212,160,0.18)" />
      <rect x="28" y="58" width="94" height="16" fill="rgba(224,79,38,0.24)" />
      <line x1="28" y1="24" x2="224" y2="92" stroke="#38BDF8" strokeWidth="2.2" />
      <line x1="28" y1="90" x2="226" y2="38" stroke="#2DD4A0" strokeWidth="2.2" />
      <circle cx="122" cy="58" r="4" fill="#E04F26" stroke="#0B0F16" strokeWidth="1.5" />
    </svg>
  );
}

export default async function HomePage() {
  const [user, flagshipMeta] = await Promise.all([getCurrentUser(), listFlagshipPacks()]);
  const hydratedAll = await Promise.all(
    flagshipMeta.map((p) => getHydratedPackBySlug(p.slug, user?.id ?? null)),
  );
  const flagshipPacks = hydratedAll.filter((p): p is HydratedPack => p !== null);

  return (
    <div className="alnd-grid-canvas alnd-grain min-h-screen text-[#0E131B]">
      {/* Floating Frosted Glass Pill Navbar */}
      <div className="sticky top-3 z-30 mx-auto max-w-6xl px-3 sm:px-6">
        <header className="alnd-nav-pill flex h-14 items-center justify-between gap-3 rounded-full px-3.5 sm:px-5">
          <Link href="/" className="flex items-center">
            <BrandMark size="sm" />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            <a
              href="#toolkit"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Study Tools
            </a>
            <a
              href="#workspace"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Workspace &amp; AI
            </a>
            <a
              href="#examples"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Examples
            </a>
            <Link
              href="/mcp"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Connect AI
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  href="/library"
                  className="alnd-keycap-secondary hidden h-9 items-center rounded-full px-4 text-xs font-semibold sm:inline-flex"
                >
                  My Library
                </Link>
                <Link
                  href="/create"
                  className="alnd-keycap-primary inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                >
                  <span>New Study Kit</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/signin"
                  className="alnd-keycap-secondary inline-flex h-9 items-center rounded-full px-3.5 text-xs font-semibold sm:px-4"
                >
                  Sign in
                </Link>
                <Link
                  href="/create"
                  className="alnd-keycap-primary inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-xs font-semibold sm:px-4"
                >
                  <span>Start Studying</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </header>
      </div>

      <main>
        {/* Above-the-Fold Hero: Crystal-Clear Positioning + REAL Working Builder */}
        <section className="mx-auto flex min-h-[calc(100dvh-5.5rem)] max-w-6xl items-center px-4 py-6 sm:px-6 sm:py-10">
          <div className="grid w-full gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-11">
            <div className="space-y-4 sm:space-y-5">
              <h1 className="font-display max-w-[16ch] text-balance text-[clamp(2.15rem,4.1vw,3.5rem)] leading-[1.03] font-bold text-[#0E131B]">
                Turn anything you&apos;re reading into active study tools.
              </h1>

              <p className="max-w-[48ch] text-[15px] leading-relaxed text-[#4A5565] sm:text-base">
                Drop a PDF, paste lecture notes, or link an article from any subject. AlignEd builds
                a cited study guide, visual concept map, two-host audio seminar, Teach-It-Back
                coach, practice exam, and flashcards in one workspace.
              </p>

              {/* 6-Tool Scannable Capabilities Grid (desktop inline; mobile shown below builder so builder sits above fold) */}
              <div className="hidden grid-cols-2 gap-2 pt-1 text-xs sm:grid-cols-3 lg:grid">
                {[
                  { icon: BookOpen, label: "Cited Guides & Cheat Sheets" },
                  { icon: Layers, label: "Concept Maps & Comparisons" },
                  { icon: Headphones, label: "2-Host Audio Seminars" },
                  { icon: Mic, label: "Teach-It-Back Coach" },
                  { icon: ListChecks, label: "Practice Exams & Rubrics" },
                  { icon: Brain, label: "Spaced Flashcards + Anki" },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-xl border border-[#0E131B]/10 bg-white/75 px-2.5 py-2 font-medium text-[#0E131B]"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#E04F26]" />
                    <span className="leading-tight">{label}</span>
                  </div>
                ))}
              </div>

              <div className="hidden flex-wrap items-center gap-4 border-t border-[#0E131B]/10 pt-4 text-xs text-[#4A5565] lg:flex">
                <span>Works for history, bio, CS, law, econ, papers, or books</span>
                <span className="text-[#0E131B]/25">|</span>
                <Link
                  href="/library"
                  className="inline-flex items-center gap-1 font-semibold text-[#0E131B] hover:text-[#E04F26]"
                >
                  <span>Browse Workspace</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="min-w-0 space-y-5">
              <LandingInstantBuilder />

              {/* Mobile-only compact capability chips & workspace jump below the instant builder */}
              <div className="space-y-3 lg:hidden">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { icon: BookOpen, label: "Cited Guides & Cheat Sheets" },
                    { icon: Layers, label: "Concept Maps & Comparisons" },
                    { icon: Headphones, label: "2-Host Audio Seminars" },
                    { icon: Mic, label: "Teach-It-Back Coach" },
                    { icon: ListChecks, label: "Practice Exams & Rubrics" },
                    { icon: Brain, label: "Spaced Flashcards + Anki" },
                  ].map(({ icon: Icon, label }) => (
                    <div
                      key={label}
                      className="flex items-center gap-2 rounded-xl border border-[#0E131B]/10 bg-white/75 px-2.5 py-2 font-medium text-[#0E131B]"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#E04F26]" />
                      <span className="leading-tight">{label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5565]">
                  <span>History, bio, CS, law, econ, papers, or books</span>
                  <Link
                    href="/library"
                    className="inline-flex items-center gap-1 font-semibold text-[#0E131B] hover:text-[#E04F26]"
                  >
                    <span>Browse Workspace</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive 6-Tool Showcase */}
        <section
          id="toolkit"
          className="border-y border-[#0E131B]/10 bg-[#E7ECF2] py-16 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl font-bold text-[#0E131B] sm:text-4xl">
                  One reading in. Six ways to actually learn it.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#4A5565]">
                Click through the tabs below to try each tool live on real history, neuroscience,
                and computer science readings.
              </p>
            </div>

            <div className="mt-8">
              <LandingToolkitShowcase packs={flagshipPacks} />
            </div>
          </div>
        </section>

        {/* Section 3: Full Workspace + Multi-Doc Folders + Share + MCP */}
        <section id="workspace" className="alnd-grid-dark border-b border-white/10 py-16 text-slate-100 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
              <div className="space-y-6">
                <h2 className="font-display text-2xl font-bold text-white sm:text-4xl">
                  Organize whole courses. Chat across every file. Connect your AI.
                </h2>
                <p className="max-w-[50ch] text-sm leading-relaxed text-slate-300 sm:text-base">
                  Normal chat threads forget your syllabus the moment you close the tab. AlignEd
                  keeps your readings, folders, notes, and memory schedule in one place, and lets
                  Claude, Cursor, or Codex plug straight in when you want an agent to help.
                </p>

                <div className="space-y-4 border-t border-white/10 pt-6 text-sm">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-sky-400">
                      <FolderOpen className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">Course folders &amp; multi-doc chat:</span>{" "}
                      <span className="text-slate-400">
                        Group PDFs and notes by class or project, search every paragraph semantically, and synthesize across multiple readings at once.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-emerald-400">
                      <Share2 className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">One-click share &amp; fork links:</span>{" "}
                      <span className="text-slate-400">
                        Send any study kit to your study group at alnd.ai/s/... so friends can play the audio seminar, flip cards, or save their own copy.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#F0734B]">
                      <Terminal className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">Works with Claude, Cursor &amp; Codex:</span>{" "}
                      <span className="text-slate-400">
                        Pair once with an 8-character code so your AI assistant can read your folders, quiz you on weak topics, and build cram kits straight into your library.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    href="/library"
                    className="alnd-keycap-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold"
                  >
                    <span>Open Library &amp; Chat</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/mcp"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/18 bg-white/[0.06] px-5 text-sm font-semibold text-white transition hover:bg-white/[0.12]"
                  >
                    <span>See 14 MCP Tools</span>
                  </Link>
                </div>
              </div>

              {/* Cross-Subject Agent Terminal Preview */}
              <div className="rounded-[18px] border border-white/12 bg-gradient-to-b from-[#1D2636] to-[#111722] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_28px_60px_-20px_rgba(0,0,0,0.85)]">
                <div className="alnd-well-dark overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 font-mono text-[11px] text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#2DD4A0]" />
                      <span>claude / aligned mcp</span>
                    </div>
                    <span className="text-sky-300">14 tools ready</span>
                  </div>

                  <div className="space-y-4 p-5 font-mono text-xs leading-relaxed">
                    <div>
                      <span className="text-[#F0734B]">$</span>{" "}
                      <span className="text-white">
                        Check which concepts I keep missing across my classes and build a condensed exam cram kit from my Week 12 readings.
                      </span>
                    </div>

                    <div className="space-y-2 border-l-2 border-white/12 pl-3.5 text-slate-300">
                      <div>
                        <span className="text-amber-300">call</span> get_struggling_concepts()
                      </div>
                      <div className="space-y-2 py-1">
                        <div className="alnd-readout-cell rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-200">NMDA Coincidence &amp; Mg2+ Plug (Neuroscience)</span>
                            <span className="text-rose-300">42% recall</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[42%] rounded-full bg-[#E04F26]" />
                          </div>
                        </div>
                        <div className="alnd-readout-cell rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-200">Al-Jabarti vs. Iqbal Framing (History)</span>
                            <span className="text-amber-300">51% recall</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[51%] rounded-full bg-amber-400" />
                          </div>
                        </div>
                      </div>
                      <div>
                        <span className="text-amber-300">call</span>{" "}
                        <span>create_pack_from_text(folder=&quot;Midterm Prep&quot;)</span>
                      </div>
                      <div className="text-emerald-300">
                        ↳ Built study kit: guide, comparison matrix, audio seminar, 12 flashcards
                      </div>
                      <div>
                        <span className="text-amber-300">call</span>{" "}
                        <span>create_share_link(permission=&quot;fork&quot;)</span>
                      </div>
                      <div className="text-sky-300">↳ https://www.alnd.ai/s/k8m2x9p4q1</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Clearly Labeled Optional Cross-Disciplinary Examples */}
        <section id="examples" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0E131B] sm:text-4xl">
                  Or explore an example study kit
                </h2>
                <p className="mt-2 max-w-xl text-sm text-[#4A5565]">
                  Want to inspect every tool before uploading your own notes? Open any of these four
                  examples spanning history, neuroscience, computer science, and economics.
                </p>
              </div>
              <Link
                href="/create"
                className="alnd-keycap-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <span>Upload My Own Material</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {flagshipPacks.map((pack) => (
                <Link
                  key={pack.slug}
                  href={`/pack/${pack.slug}`}
                  className="alnd-plate group flex flex-col overflow-hidden rounded-2xl transition duration-200 hover:-translate-y-0.5 hover:border-[#0E131B]/25"
                >
                  <div className="h-28 w-full border-b border-[#0E131B]/10 bg-[#0B0F16]">
                    <SubjectThumbnail slug={pack.slug} />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-semibold text-[#E04F26]">{pack.subject}</span>
                        <span className="text-[#667385]">Example</span>
                      </div>
                      <h3 className="font-display mt-2 text-base font-bold leading-snug text-[#0E131B] group-hover:text-[#E04F26]">
                        {pack.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#4A5565]">
                        {pack.subtitle}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#0E131B]/10 pt-3 font-mono text-[11px]">
                      <span className="tabular-nums text-[#667385]">
                        {pack.reviewItems.length} cards / Audio
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0E131B] group-hover:text-[#E04F26]">
                        Explore <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#0E131B]/10 bg-[#EAEFF5] py-8 text-xs text-[#4A5565]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <BrandMark size="sm" />
            <span className="text-[#667385]">
              Built by{" "}
              <a
                href="https://www.joshhegstad.com"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#0E131B] underline decoration-[#0E131B]/25 underline-offset-4 hover:decoration-[#E04F26]"
              >
                Joshua Hegstad
              </a>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <Link href="/library" className="hover:text-[#0E131B]">
              Library
            </Link>
            <Link href="/create" className="hover:text-[#0E131B]">
              Create
            </Link>
            <Link href="/chat" className="hover:text-[#0E131B]">
              Chat
            </Link>
            <Link href="/study" className="hover:text-[#0E131B]">
              Study Hub
            </Link>
            <Link href="/mcp" className="hover:text-[#0E131B]">
              MCP Setup
            </Link>
            <Link href="/settings" className="hover:text-[#0E131B]">
              Pricing &amp; API Keys
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

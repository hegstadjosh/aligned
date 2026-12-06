import Link from "next/link";
import { ArrowUpRight, Layers, Share2, Terminal, Upload } from "lucide-react";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug, listFlagshipPacks, type HydratedPack } from "@/server/packs";
import { LandingInteractiveHero } from "@/components/LandingInteractiveHero";
import { LandingMiniCheck } from "@/components/LandingMiniCheck";
import { BrandMark } from "@/components/BrandMark";

export const dynamic = "force-dynamic";

function CourseThumbnail({ slug }: { slug: string }) {
  if (slug === "strategic-game-theory") {
    return (
      <svg viewBox="0 0 260 124" className="h-full w-full" aria-hidden="true">
        <rect width="260" height="124" fill="#0B0F16" />
        <line x1="20" y1="38" x2="240" y2="38" stroke="rgba(255,255,255,0.1)" />
        <line x1="20" y1="78" x2="240" y2="78" stroke="rgba(255,255,255,0.1)" />
        <line x1="92" y1="16" x2="92" y2="112" stroke="rgba(255,255,255,0.1)" />
        <line x1="166" y1="16" x2="166" y2="112" stroke="rgba(255,255,255,0.1)" />
        <rect x="167" y="79" width="72" height="32" fill="rgba(224,79,38,0.22)" stroke="#E04F26" strokeWidth="1.2" />
        <text x="129" y="62" fill="#94A3B8" fontSize="11" fontFamily="monospace" textAnchor="middle">3, 3</text>
        <text x="203" y="62" fill="#38BDF8" fontSize="11" fontFamily="monospace" textAnchor="middle">0, 5</text>
        <text x="129" y="99" fill="#2DD4A0" fontSize="11" fontFamily="monospace" textAnchor="middle">5, 0</text>
        <text x="203" y="99" fill="#FFB49C" fontSize="11" fontFamily="monospace" fontWeight="700" textAnchor="middle">1, 1 *</text>
        <text x="129" y="30" fill="#2DD4A0" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Cooperate</text>
        <text x="203" y="30" fill="#2DD4A0" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Defect</text>
        <text x="54" y="62" fill="#38BDF8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Cooperate</text>
        <text x="54" y="99" fill="#38BDF8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Defect</text>
      </svg>
    );
  }

  if (slug === "optimization-ml-landscapes") {
    return (
      <svg viewBox="0 0 260 118" className="h-full w-full" aria-hidden="true">
        <rect width="260" height="118" fill="#0B0F16" />
        <line x1="28" y1="98" x2="238" y2="98" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
        <line x1="28" y1="16" x2="28" y2="98" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
        <path d="M 46 22 Q 134 140 222 22" fill="none" stroke="rgba(56,189,248,0.25)" strokeWidth="6" />
        <path d="M 46 22 Q 134 140 222 22" fill="none" stroke="#38BDF8" strokeWidth="2.4" />
        <line x1="146" y1="92" x2="214" y2="42" stroke="#F59E0B" strokeWidth="1.8" strokeDasharray="5 4" />
        <circle cx="180" cy="67" r="7.5" fill="rgba(224,79,38,0.3)" />
        <circle cx="180" cy="67" r="4" fill="#E04F26" stroke="#0B0F16" strokeWidth="1.5" />
        <circle cx="134" cy="81" r="3.5" fill="#2DD4A0" />
        <text x="218" y="24" fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="end">L(w)</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 118" className="h-full w-full" aria-hidden="true">
      <rect width="260" height="118" fill="#0B0F16" />
      <line x1="28" y1="98" x2="238" y2="98" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
      <line x1="28" y1="16" x2="28" y2="98" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
      <polygon points="28,24 122,58 28,58" fill="rgba(56,189,248,0.18)" />
      <polygon points="28,90 122,74 28,74" fill="rgba(45,212,160,0.18)" />
      <rect x="28" y="58" width="94" height="16" fill="rgba(224,79,38,0.24)" />
      <polygon points="122,58 148,67 122,74" fill="rgba(251,113,133,0.44)" />
      <line x1="28" y1="24" x2="224" y2="94" stroke="#38BDF8" strokeWidth="2.3" />
      <line x1="28" y1="90" x2="226" y2="38" stroke="#2DD4A0" strokeWidth="2.3" />
      <line x1="28" y1="74" x2="226" y2="22" stroke="#F59E0B" strokeWidth="1.8" strokeDasharray="5 4" />
      <circle cx="122" cy="58" r="7.5" fill="rgba(224,79,38,0.3)" />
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
              href="#courses"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Free Courses
            </a>
            <a
              href="#study-loop"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              How It Works
            </a>
            <a
              href="#agent-layer"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4A5565] transition hover:bg-[#0E131B]/[0.05] hover:text-[#0E131B]"
            >
              Connect AI
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/studio"
              className="alnd-keycap-primary inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <span>{user ? "Open Studio" : "Launch Studio"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>
      </div>

      <main>
        {/* 1-Viewport Split Hero: Plain Pitch + Live 3D-Bezel Instrument Workbench */}
        <section id="showcase" className="mx-auto flex min-h-[calc(100dvh-5.5rem)] max-w-6xl items-center px-4 py-5 sm:px-6 sm:py-8 lg:py-9">
          <div className="grid w-full gap-7 lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-10">
            <div className="space-y-4 sm:space-y-5">
              <h1 className="font-display max-w-[16ch] text-balance text-[clamp(2.25rem,3.9vw,3.35rem)] leading-[1.03] font-bold text-[#0E131B]">
                Turn course readings into live math labs and spaced recall.
              </h1>

              <p className="max-w-[46ch] text-[15px] leading-relaxed text-[#4A5565] sm:text-base">
                Drop a textbook PDF or paste lecture notes. AlignEd builds cited study guides,
                60fps interactive models you can drag, step-by-step worked problems, and FSRS-5
                review decks synced to your AI.
              </p>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:gap-3">
                <Link
                  href="/studio?compose=1"
                  className="alnd-keycap-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold sm:w-auto sm:px-5"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span>Drop PDF or Paste Notes</span>
                </Link>
                <Link
                  href="/pack/micro-equilibrium-taxes"
                  className="alnd-keycap-secondary inline-flex min-h-[46px] w-full items-center justify-center whitespace-nowrap rounded-xl px-4 text-sm font-semibold sm:w-auto sm:px-5"
                >
                  <span>Browse Courses</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2.5 border-t border-[#0E131B]/10 pt-4 sm:gap-4 sm:pt-5">
                <div>
                  <div className="font-display whitespace-nowrap text-[15px] font-bold tabular-nums text-[#0E131B] sm:text-lg">
                    3 courses
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#4A5565] sm:text-xs">
                    Open with no login
                  </div>
                </div>
                <div>
                  <div className="font-display whitespace-nowrap text-[15px] font-bold tabular-nums text-[#0E131B] sm:text-lg">
                    60fps labs
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#4A5565] sm:text-xs">
                    Curves, Nash, gradients
                  </div>
                </div>
                <div>
                  <div className="font-display whitespace-nowrap text-[15px] font-bold tabular-nums text-[#0E131B] sm:text-lg">
                    10 MCP tools
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#4A5565] sm:text-xs">
                    Claude &amp; Codex sync
                  </div>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <LandingInteractiveHero packs={flagshipPacks} />
            </div>
          </div>
        </section>

        {/* Chapter 2: Visual Study Pipeline Triptych (Real Artifacts, Not Text Boxes) */}
        <section
          id="study-loop"
          className="border-y border-[#0E131B]/10 bg-[#E7ECF2] py-16 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl font-bold text-[#0E131B] sm:text-4xl">
                  How dense material becomes exam-ready intuition.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#4A5565]">
                Every generated study pack links directly back to your source paragraphs and tests
                recall before showing answers.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {/* Plate 1: Source-Cited Grounding */}
              <div className="alnd-plate flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#0E131B]">
                      Source-cited guides
                    </h3>
                    <span className="font-mono text-[11px] font-medium text-[#0D8A6A]">Hybrid RAG</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4A5565]">
                    Large PDFs extract locally in your browser with clickable passage citations and diagram crops.
                  </p>

                  <div className="mt-4 space-y-2.5 rounded-xl border border-[#0E131B]/10 bg-[#F3F5F8] p-3.5 shadow-[inset_0_1.5px_4px_rgba(14,19,27,0.08)]">
                    <div className="rounded-lg border border-[#0E131B]/10 bg-white p-2.5 text-xs">
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#667385]">
                        <span className="font-semibold text-[#E04F26]">[§2] Ch. 4 Welfare Analysis</span>
                        <span>p. 114</span>
                      </div>
                      <p className="mt-1 leading-relaxed text-[#4A5565]">
                        Statutory tax placement does not alter market incidence; the inelastic side bears the greater share.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 px-1 font-mono text-[10px] text-[#667385]">
                      <span className="h-px flex-1 bg-[#0E131B]/15" />
                      <span>grounded takeaway</span>
                      <span className="h-px flex-1 bg-[#0E131B]/15" />
                    </div>

                    <div className="rounded-lg border-l-2 border-[#E04F26] bg-white px-3 py-2 text-xs font-medium text-[#0E131B]">
                      Buyer share equals{" "}
                      <span className="font-mono text-[#E04F26]">
                        |E<sub>s</sub>| / (|E<sub>s</sub>| + |E<sub>d</sub>|)
                      </span>{" "}
                      regardless of who remits the tax.
                    </div>
                  </div>
                </div>
                <p className="mt-3 font-mono text-[11px] text-[#667385]">
                  768-dim vector + keyword index per pack
                </p>
              </div>

              {/* Plate 2: Live Interactive Lead-and-Reveal */}
              <LandingMiniCheck />

              {/* Plate 3: FSRS-5 Forgetting Curve Visual */}
              <div className="alnd-plate flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#0E131B]">
                      Spaced retrieval loop
                    </h3>
                    <span className="font-mono text-[11px] font-medium text-[#2563EB]">FSRS-5</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4A5565]">
                    Flashcards, cloze blanks, and mini-problems share one forgetting curve per concept.
                  </p>

                  <div className="mt-4 rounded-xl border border-[#0E131B]/10 bg-[#0D1219] p-3.5 text-white shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)]">
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>Recall probability R(t)</span>
                      <span className="text-emerald-400">Target 90%</span>
                    </div>
                    <svg viewBox="0 0 260 94" className="mt-1.5 h-auto w-full" aria-hidden="true">
                      <line x1="12" y1="28" x2="248" y2="28" stroke="rgba(45,212,160,0.35)" strokeDasharray="4 4" />
                      <path d="M 14 14 Q 36 52 72 80" fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="1.8" strokeDasharray="3 3" />
                      <path d="M 14 14 Q 50 24 72 28 L 72 14 Q 124 22 162 28 L 162 14 Q 214 19 246 24" fill="none" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                      <circle cx="72" cy="14" r="3.5" fill="#E04F26" />
                      <circle cx="162" cy="14" r="3.5" fill="#2DD4A0" />
                      <text x="72" y="88" fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Day 1</text>
                      <text x="162" y="88" fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Day 6</text>
                      <text x="236" y="88" fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">Day 19</text>
                    </svg>
                    <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px] font-medium">
                      <div className="rounded-md border border-rose-400/50 bg-rose-500/24 py-1 text-center text-rose-100">
                        Again 10m
                      </div>
                      <div className="rounded-md border border-emerald-400/45 bg-emerald-500/20 py-1 text-center text-emerald-100">
                        Good 6d
                      </div>
                      <div className="rounded-md border border-sky-400/45 bg-sky-500/20 py-1 text-center text-sky-100">
                        Easy 19d
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-3 font-mono text-[11px] text-[#667385]">
                  Surfaces weakest concepts automatically
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 3: Recessed Dark Hardware Bay for MCP AI Agent Integration */}
        <section id="agent-layer" className="alnd-grid-dark border-b border-white/10 py-16 text-slate-100 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
              <div className="space-y-6">
                <h2 className="font-display text-2xl font-bold text-white sm:text-4xl">
                  Your AI remembers what you missed yesterday.
                </h2>
                <p className="max-w-[50ch] text-sm leading-relaxed text-slate-300 sm:text-base">
                  Normal chats forget your syllabus as soon as you close the tab. Pair Claude Code,
                  Cursor, or Codex once over MCP so your agent reads your folders, targets your
                  lowest-mastery concepts, and logs FSRS-5 reviews back to your bench.
                </p>

                <div className="space-y-4 border-t border-white/10 pt-6 text-sm">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-sky-400">
                      <Terminal className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">One-paste 8-character pairing:</span>{" "}
                      <span className="text-slate-400">
                        Generate a code in Studio, paste one setup prompt into your terminal, and connect over authenticated HTTP MCP.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-emerald-400">
                      <Layers className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">Shared mastery state:</span>{" "}
                      <span className="text-slate-400">
                        Quiz yourself in your CLI or desktop agent and watch your AlignEd mastery bars and due schedule update live.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#F0734B]">
                      <Share2 className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="font-semibold text-white">One-click forkable packs:</span>{" "}
                      <span className="text-slate-400">
                        Share any study pack at alnd.ai/s/token so classmates can drag the labs and fork a personal copy.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-1">
                  <Link
                    href="/studio?drawer=connect"
                    className="alnd-keycap-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-sm font-semibold"
                  >
                    <span>Pair Claude or Codex in Studio</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Machined Dark Terminal + Live Mastery Telemetry Split Frame */}
              <div className="rounded-[18px] border border-white/12 bg-gradient-to-b from-[#1D2636] to-[#111722] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_28px_60px_-20px_rgba(0,0,0,0.85)]">
                <div className="alnd-well-dark overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 font-mono text-[11px] text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#2DD4A0]" />
                      <span>claude-code / aligned mcp</span>
                    </div>
                    <span className="text-sky-300">/api/mcp/mcp</span>
                  </div>

                  <div className="space-y-4 p-5 font-mono text-xs leading-relaxed">
                    <div>
                      <span className="text-[#F0734B]">$</span>{" "}
                      <span className="text-white">
                        Check my weakest microeconomics concepts and build a focused review pack from Week 4 notes.
                      </span>
                    </div>

                    <div className="space-y-2 border-l-2 border-white/12 pl-3.5 text-slate-300">
                      <div>
                        <span className="text-amber-300">call</span> get_struggling_concepts()
                      </div>
                      <div className="space-y-2 py-1">
                        <div className="alnd-readout-cell rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-200">Quadratic Deadweight Loss</span>
                            <span className="text-rose-300">38% mastery</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[38%] rounded-full bg-[#E04F26]" />
                          </div>
                        </div>
                        <div className="alnd-readout-cell rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-200">Mixed-Strategy Indifference</span>
                            <span className="text-amber-300">44% mastery</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[44%] rounded-full bg-amber-400" />
                          </div>
                        </div>
                      </div>
                      <div>
                        <span className="text-amber-300">call</span>{" "}
                        <span>create_pack_from_text(folder=&quot;Econ Foundations&quot;)</span>
                      </div>
                      <div className="text-emerald-300">
                        ↳ Created pack: Tax Incidence &amp; Elasticities (1 live lab, 2 problems, 10 cards)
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

        {/* Chapter 4: Tactile Open Course Folio Shelf */}
        <section id="courses" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0E131B] sm:text-4xl">
                  Start with an open course
                </h2>
                <p className="mt-2 max-w-xl text-sm text-[#4A5565]">
                  Every flagship course opens immediately with full interactive models, worked
                  derivations, and FSRS-5 review cards.
                </p>
              </div>
              <Link
                href="/studio"
                className="alnd-keycap-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <span>Open full workspace</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#E04F26]" />
              </Link>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {flagshipPacks.map((pack) => (
                <Link
                  key={pack.slug}
                  href={`/pack/${pack.slug}`}
                  className="alnd-plate group flex flex-col overflow-hidden rounded-2xl transition duration-200 hover:-translate-y-0.5 hover:border-[#0E131B]/25"
                >
                  <div className="h-32 w-full border-b border-[#0E131B]/10 bg-[#0B0F16]">
                    <CourseThumbnail slug={pack.slug} />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-[#E04F26]">{pack.subject}</span>
                        <span className="text-[#667385]">{pack.difficulty}</span>
                      </div>
                      <h3 className="font-display mt-2 text-lg font-bold leading-snug text-[#0E131B] group-hover:text-[#E04F26]">
                        {pack.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#4A5565]">{pack.subtitle}</p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#0E131B]/10 pt-3.5 font-mono text-[11px]">
                      <span className="tabular-nums text-[#667385]">
                        {pack.reviewItems.length} cards / {pack.problemSet?.problems.length ?? 0} problems
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0E131B] group-hover:text-[#E04F26]">
                        Open <ArrowUpRight className="h-3.5 w-3.5" />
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
            <Link href="/studio" className="hover:text-[#0E131B]">
              Studio
            </Link>
            <Link href="/studio?drawer=connect" className="hover:text-[#0E131B]">
              MCP Agent Setup
            </Link>
            <Link href="/studio?drawer=account" className="hover:text-[#0E131B]">
              Free Tier &amp; BYOK
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

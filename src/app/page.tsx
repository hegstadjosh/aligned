import Link from "next/link";
import { ArrowRight, Layers, Share2, Terminal, Upload } from "lucide-react";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug, listFlagshipPacks, type HydratedPack } from "@/server/packs";
import { LandingInteractiveHero } from "@/components/LandingInteractiveHero";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, flagshipMeta] = await Promise.all([getCurrentUser(), listFlagshipPacks()]);
  const hydratedAll = await Promise.all(
    flagshipMeta.map((p) => getHydratedPackBySlug(p.slug, user?.id ?? null)),
  );
  const flagshipPacks = hydratedAll.filter((p): p is HydratedPack => p !== null);

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#111318]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#faf9f6]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#111318] font-mono text-xs font-bold text-white">
              A
            </span>
            <span className="text-base font-semibold tracking-tight">AlignEd</span>
            <span className="hidden font-mono text-[11px] text-[#57534e] sm:inline">alnd.ai</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-5">
            <a
              href="#showcase"
              className="hidden text-xs font-medium text-[#57534e] hover:text-[#111318] md:inline"
            >
              Flagship Courses
            </a>
            <a
              href="#loop"
              className="hidden text-xs font-medium text-[#57534e] hover:text-[#111318] md:inline"
            >
              How It Works
            </a>
            <a
              href="#agent-layer"
              className="hidden text-xs font-medium text-[#57534e] hover:text-[#111318] md:inline"
            >
              Connect Your AI
            </a>
            <Link
              href="/studio"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1e40af] px-4 text-xs font-medium text-white shadow-xs transition hover:bg-[#1e3a8a]"
            >
              {user ? "Open Studio" : "Launch Studio"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero + Immediate Zero-Login Interactive Showcase */}
        <section id="showcase" className="border-b border-black/10 py-7 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-end">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#1e40af]">
                  Interactive Quantitative Study Studio
                </p>
                <h1 className="mt-2.5 max-w-[18ch] text-[clamp(2.1rem,4.2vw,3.25rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-[#111318]">
                  Turn dense readings into interactive understanding.
                </h1>
              </div>

              <div className="space-y-4 lg:pb-1">
                <p className="max-w-[54ch] text-base leading-relaxed text-[#57534e]">
                  Paste a confusing paragraph or drop a textbook PDF. AlignEd turns course material
                  into cited study guides, live quantitative labs, Lead-and-Reveal worked problems,
                  and FSRS-5 spaced retrieval that tracks what you actually know.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/studio?compose=1"
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#111318] px-5 text-sm font-medium text-white transition hover:bg-neutral-800"
                  >
                    <Upload className="h-4 w-4" />
                    Paste a Reading or Drop PDF
                  </Link>
                  <Link
                    href="/pack/micro-equilibrium-taxes"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-black/15 bg-white px-5 text-sm font-medium text-[#111318] transition hover:border-black/35"
                  >
                    Explore Flagship Courses
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Live Actionable Preview Stage */}
            <div className="mt-6 border-t border-black/10 pt-5">
              <LandingInteractiveHero packs={flagshipPacks} />
            </div>
          </div>
        </section>

        {/* Full-Bleed Hairline Band: The 4-Stage Closed Learning Loop */}
        <section id="loop" className="border-b border-black/10 bg-[#f2efe9] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#1e40af]">
                Built Against Passive AI Offloading
              </p>
              <h2 className="mt-2.5 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                One closed loop from source reading to durable mastery.
              </h2>
            </div>

            <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-black/10 bg-black/10 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  num: "01",
                  title: "Paste in 5s or Upload PDF",
                  body: "Drop a 40-page textbook chapter or paste one confusing paragraph. Pages extract locally in your browser with automatic diagram cropping and hybrid vector + keyword indexing.",
                },
                {
                  num: "02",
                  title: "Manipulate Live Models",
                  body: "Every quantitative concept generates a real interactive instrument: shift supply and tax wedges, flip game-theory equilibria, or step gradient descent at 60fps.",
                },
                {
                  num: "03",
                  title: "Lead-and-Reveal Practice",
                  body: "Instead of dumping full homework answers, each worked problem asks you to commit to the next strategic move before revealing the math, ending with rubric grading.",
                },
                {
                  num: "04",
                  title: "Multi-Type FSRS-5 Loop",
                  body: "Flashcards, multiple-choice checks, cloze deletions, and mini-problems share one FSRS-5 forgetting curve, surfacing your exact weakest concepts before exams.",
                },
              ].map((step) => (
                <div key={step.num} className="bg-[#faf9f6] p-6">
                  <div className="font-mono text-xs font-semibold text-[#1e40af]">{step.num}</div>
                  <h3 className="mt-2 text-base font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534e]">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Full-Bleed Dark Technical Chapter: External AI Agent Layer & Forkable Sharing */}
        <section id="agent-layer" className="border-b border-white/10 bg-[#0b0e14] py-14 text-neutral-100 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-center">
              <div className="space-y-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-sky-400">
                  Persistent Context & Agent Workspace
                </p>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
                  Connect your AI once. Study anywhere.
                </h2>
                <p className="text-sm leading-relaxed text-neutral-400">
                  AI models forget your syllabus and your weak spots as soon as a chat ends. AlignEd
                  gives Claude Code, Claude Desktop, Codex, and Antigravity a persistent study
                  library: folders with inherited course context, live mastery scores, and 1-click
                  forkable course links.
                </p>

                <div className="space-y-3 border-t border-white/10 pt-5 text-sm">
                  <div className="flex items-start gap-3">
                    <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                    <div>
                      <span className="font-medium text-white">One-paste agent pairing:</span>{" "}
                      <span className="text-neutral-400">
                        Generate an 8-character code in Studio and paste one prompt into your AI to
                        connect via MCP with SHA-256 hashed tokens.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <span className="font-medium text-white">Closed-loop mastery memory:</span>{" "}
                      <span className="text-neutral-400">
                        Your agent can query your lowest-mastery concepts, quiz you conversationally,
                        and write review ratings straight back to FSRS-5.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <span className="font-medium text-white">Forkable Course Packs:</span>{" "}
                      <span className="text-neutral-400">
                        Share any study pack at alnd.ai/s/token so classmates or students can run
                        labs, review cards, or fork a copy with one click.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    href="/studio?drawer=connect"
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-[#0b0e14] transition hover:bg-neutral-200"
                  >
                    Connect Your AI in Studio
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Tactile Terminal Preview */}
              <div className="overflow-hidden rounded-xl border border-white/12 bg-[#111622] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_50px_-20px_rgba(0,0,0,0.8)]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 font-mono text-[11px] text-neutral-400">
                  <span>claude-code · aligned mcp</span>
                  <span className="text-emerald-400">connected · /api/mcp/mcp</span>
                </div>
                <div className="space-y-4 p-5 font-mono text-xs leading-relaxed">
                  <div>
                    <span className="text-sky-400">$</span>{" "}
                    <span className="text-white">
                      Check my weakest microeconomics concepts and build a focused review pack from
                      my Week 4 notes.
                    </span>
                  </div>
                  <div className="space-y-1.5 border-l-2 border-white/15 pl-3.5 text-neutral-300">
                    <div>
                      <span className="text-amber-300">tool</span>{" "}get_struggling_concepts()
                    </div>
                    <div className="text-neutral-400">
                      {"->"} 1. Quadratic Deadweight Loss (38% mastery, 2 due)
                    </div>
                    <div className="text-neutral-400">
                      {"->"} 2. Mixed-Strategy Indifference (44% mastery, 2 due)
                    </div>
                    <div className="pt-1">
                      <span className="text-amber-300">tool</span>{" "}create_pack_from_text(folder=&quot;Econ
                      Foundations&quot;)
                    </div>
                    <div className="text-emerald-300">
                      Created pack: Tax Incidence &amp; Elasticities (1 interactive lab, 2
                      Lead-and-Reveal problems, 10 FSRS-5 items)
                    </div>
                    <div>
                      <span className="text-amber-300">tool</span>{" "}create_share_link(permission=&quot;fork&quot;)
                    </div>
                    <div className="text-sky-300">https://www.alnd.ai/s/k8m2x9p4q1</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Flagship Course Catalog Strip */}
        <section className="py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#1e40af]">
                  Zero-Login Open Library
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em]">
                  Start studying immediately
                </h2>
              </div>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#1e40af] hover:underline"
              >
                Open full workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-6 divide-y divide-black/10 border-y border-black/10">
              {flagshipPacks.map((pack) => (
                <Link
                  key={pack.slug}
                  href={`/pack/${pack.slug}`}
                  className="group flex flex-col justify-between gap-4 py-5 transition hover:bg-black/[0.02] sm:flex-row sm:items-center sm:px-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#57534e]">
                      <span className="font-semibold uppercase tracking-wider text-[#1e40af]">
                        {pack.subject}
                      </span>
                      <span>·</span>
                      <span>{pack.difficulty}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {pack.reviewItems.length} FSRS-5 items ·{" "}
                        {pack.problemSet?.problems.length ?? 0} worked problems
                      </span>
                    </div>
                    <h3 className="text-base font-semibold tracking-tight text-[#111318] group-hover:text-[#1e40af]">
                      {pack.title}
                    </h3>
                    <p className="max-w-2xl text-sm text-[#57534e]">{pack.subtitle}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-[#111318] group-hover:text-[#1e40af]">
                    Study pack <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 py-8 text-xs text-[#57534e]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 font-mono">
            <span className="font-semibold text-[#111318]">AlignEd</span>
            <span>·</span>
            <span>alnd.ai</span>
            <span>·</span>
            <span>Independent study platform built by </span>
            <a
              href="https://www.joshhegstad.org"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#111318]"
            >
              Joshua Hegstad
            </a>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/studio" className="hover:text-[#111318]">
              Studio
            </Link>
            <Link href="/studio?drawer=connect" className="hover:text-[#111318]">
              MCP Agent Setup
            </Link>
            <Link href="/studio?drawer=account" className="hover:text-[#111318]">
              Free Tier &amp; BYOK
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

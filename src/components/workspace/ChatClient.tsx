"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
} from "lucide-react";
import type { SessionUser } from "@/server/auth";
import type {
  LibraryFolderSummary,
  LibraryPackSummary,
  LibrarySourceSummary,
} from "@/server/packs";
import { MathMarkdown } from "@/components/MathMarkdown";
import { byokHeaders } from "@/lib/byok";

interface CitedMeta {
  chunkIndex: number;
  pageNumber: number;
  heading: string;
  sourceTitle: string;
  snippet: string;
}

export function ChatClient({
  user,
  folders,
  sources,
  userPacks,
  guestPacks,
  flagships,
  initialSourceIds = [],
}: {
  user: SessionUser | null;
  folders: LibraryFolderSummary[];
  sources: LibrarySourceSummary[];
  userPacks: LibraryPackSummary[];
  guestPacks: LibraryPackSummary[];
  flagships: LibraryPackSummary[];
  initialSourceIds?: string[];
}) {
  const personalPacks = user ? userPacks : guestPacks;
  const defaultScope =
    initialSourceIds.length > 0 && user
      ? "sources"
      : personalPacks.length > 0
        ? `pack:${personalPacks[0]!.slug}`
        : flagships[0]
          ? `pack:${flagships[0].slug}`
          : "library";

  const [scopeChoice, setScopeChoice] = useState<string>(defaultScope);
  const [selectedSources] = useState<string[]>(initialSourceIds);
  const [mode, setMode] = useState<"direct" | "socratic" | "quiz">("direct");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>(
    [],
  );
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [citedPassages, setCitedPassages] = useState<CitedMeta[]>([]);
  const [activeCiteIdx, setActiveCiteIdx] = useState<number | null>(null);
  const [savingCards, setSavingCards] = useState(false);
  const [cardsSavedMsg, setCardsSavedMsg] = useState<string | null>(null);

  const activePackSlug = scopeChoice.startsWith("pack:") ? scopeChoice.slice(5) : null;

  const sendMessage = async (override?: string) => {
    const content = (override ?? input).trim();
    if (!content || loading) return;

    const nextHistory = [...messages, { role: "user" as const, content }];
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setInput("");
    setError(null);
    setCardsSavedMsg(null);
    setLoading(true);

    try {
      const payload: Record<string, unknown> = {
        mode,
        messages: nextHistory,
      };
      if (scopeChoice.startsWith("pack:")) {
        payload.scope = "pack";
        payload.packSlug = scopeChoice.slice(5);
      } else if (scopeChoice.startsWith("folder:")) {
        payload.scope = "folder";
        payload.folderId = scopeChoice.slice(7);
      } else if (scopeChoice === "sources" && selectedSources.length > 0) {
        payload.scope = "sources";
        payload.sourceIds = selectedSources;
      } else {
        payload.scope = "library";
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify(payload),
      });

      if (!res.ok || !res.body) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || "Could not answer right now.");
      }

      const rawMeta = res.headers.get("x-aligned-cited-chunks");
      if (rawMeta) {
        try {
          const parsed = JSON.parse(decodeURIComponent(rawMeta)) as CitedMeta[];
          if (Array.isArray(parsed)) setCitedPassages(parsed);
        } catch {
          // optional header
        }
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accum = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accum += decoder.decode(value, { stream: true });
        setMessages([...nextHistory, { role: "assistant", content: accum }]);
      }
    } catch (err) {
      setMessages(nextHistory);
      setError(err instanceof Error ? err.message : "Chat request failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCardsFromChat = async () => {
    if (!activePackSlug || messages.length === 0) return;
    setSavingCards(true);
    setCardsSavedMsg(null);
    try {
      const transcript = messages
        .slice(-6)
        .map((m) => `${m.role}: ${m.content}`)
        .join("\n\n");
      const res = await fetch(`/api/packs/${encodeURIComponent(activePackSlug)}/add-cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({ topicOrTranscript: transcript }),
      });
      const data = (await res.json()) as { addedCount?: number; error?: string };
      if (!res.ok) {
        setCardsSavedMsg(data.error || "Could not add flashcards.");
      } else {
        setCardsSavedMsg(`Added ${data.addedCount ?? 4} new flashcards to this kit's deck.`);
      }
    } finally {
      setSavingCards(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] max-w-6xl flex-col px-4 py-4 sm:px-6 lg:h-screen lg:py-6">
      {/* Top Scope & Teaching Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold">Cited Study Chat</h1>
          <p className="text-xs opacity-70">
            Ask across a single reading, an entire course folder, or your whole library with inline source citations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Choose chat scope"
            value={scopeChoice}
            onChange={(e) => {
              setScopeChoice(e.target.value);
              setMessages([]);
              setCitedPassages([]);
            }}
            className="h-9 max-w-[300px] rounded-xl border border-current/15 bg-white px-3 text-xs font-semibold text-[#0E131B] outline-none dark:bg-[#131A26] dark:text-[#F1F5F9]"
          >
            {selectedSources.length > 0 && user && (
              <option value="sources">Selected documents ({selectedSources.length})</option>
            )}
            {user && sources.length > 0 && (
              <option value="library">All my library sources ({sources.length})</option>
            )}
            {user && folders.length > 0 && (
              <optgroup label="Course folders (multi-doc)">
                {folders.map((f) => (
                  <option key={f.id} value={`folder:${f.id}`}>
                    Folder: {f.name}
                  </option>
                ))}
              </optgroup>
            )}
            {personalPacks.length > 0 && (
              <optgroup label={user ? "Your study kits" : "Your session kits"}>
                {personalPacks.map((p) => (
                  <option key={p.id} value={`pack:${p.slug}`}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Example study kits">
              {flagships.map((p) => (
                <option key={p.id} value={`pack:${p.slug}`}>
                  Example: {p.title}
                </option>
              ))}
            </optgroup>
          </select>

          <div className="alnd-trough inline-flex rounded-xl p-1 text-[11px]">
            {(
              [
                { id: "direct", label: "Cited Q&A" },
                { id: "socratic", label: "Socratic" },
                { id: "quiz", label: "Quiz Me" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  mode === m.id ? "alnd-pill-active" : "opacity-70 hover:opacity-100"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Chat Thread + Live Cited Source Inspector */}
      <div className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="alnd-plate flex min-h-0 flex-col overflow-hidden rounded-2xl">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {messages.length === 0 && (
              <div className="mx-auto max-w-lg space-y-4 py-6 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E04F26]/14 text-[#E04F26]">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold">
                    {personalPacks.length > 0
                      ? "Ask anything grounded in your readings"
                      : "Try Cited Chat on an example reading"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed opacity-75">
                    Every answer cites the exact passage so you never have to wonder whether the AI
                    made it up. Click any [§] chip to inspect the quote on the right.
                  </p>
                </div>
                <div className="grid gap-2 text-left text-xs">
                  {[
                    "Compare the main arguments or mechanisms here in a concise table.",
                    "Give me a tough exam question from this material and wait for my answer.",
                    "What are the 3 subtleties students most commonly misunderstand in this reading?",
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="alnd-keycap-secondary rounded-xl px-3.5 py-2.5 text-left font-medium"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {personalPacks.length === 0 && (
                  <p className="pt-2 text-xs opacity-70">
                    Want to chat with your own PDFs?{" "}
                    <Link href="/create" className="font-semibold text-[#E04F26] hover:underline">
                      Upload or paste your material here
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "ml-auto max-w-[85%] bg-[#E04F26] text-white"
                    : "max-w-[92%] border border-current/10 bg-black/[0.025] dark:bg-white/[0.04]"
                }`}
              >
                <MathMarkdown
                  content={m.content || "..."}
                  onCitationClick={(ci) => setActiveCiteIdx(ci)}
                />
              </div>
            ))}

            {error && (
              <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}
          </div>

          {/* Action Strip: Turn chat into flashcards */}
          {messages.length >= 2 && activePackSlug && personalPacks.some((p) => p.slug === activePackSlug) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 bg-black/[0.02] px-4 py-2 text-xs dark:bg-white/[0.02]">
              <span className="opacity-75">
                {cardsSavedMsg || "Turn what you just discussed into spaced-repetition flashcards."}
              </span>
              <button
                type="button"
                disabled={savingCards}
                onClick={() => void handleSaveCardsFromChat()}
                className="alnd-keycap-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold"
              >
                {savingCards ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : cardsSavedMsg ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Plus className="h-3.5 w-3.5 text-[#E04F26]" />
                )}
                <span>Make 4 Flashcards</span>
              </button>
            </div>
          )}

          {/* Composer Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex gap-2 border-t border-current/10 p-3 sm:p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === "quiz"
                  ? "Type your answer or ask for the next question..."
                  : "Ask a question about your readings..."
              }
              className="h-11 min-w-0 flex-1 rounded-xl border border-current/15 bg-white/80 px-3.5 text-sm outline-none focus:border-[#E04F26] dark:bg-black/30"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Send message"
              className="alnd-keycap-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </div>

        {/* Right Cited Passage Inspector (Desktop) */}
        <aside className="alnd-plate hidden min-h-0 flex-col overflow-hidden rounded-2xl lg:flex">
          <div className="flex items-center justify-between border-b border-current/10 px-4 py-3">
            <span className="font-display flex items-center gap-1.5 text-xs font-bold">
              <BookOpen className="h-3.5 w-3.5 text-[#E04F26]" />
              <span>Retrieved Passages</span>
            </span>
            <span className="font-mono text-[10px] opacity-60">{citedPassages.length} cited</span>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {citedPassages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-current/15 p-4 text-xs leading-relaxed opacity-70">
                <Sparkles className="mb-2 h-4 w-4 text-[#E04F26]" />
                Ask a question and the exact source paragraphs retrieved for the answer will appear
                here with page numbers.
              </div>
            ) : (
              citedPassages.map((c, idx) => {
                const isHot = activeCiteIdx === c.chunkIndex;
                return (
                  <div
                    key={`${c.chunkIndex}-${idx}`}
                    className={`rounded-xl border p-3 text-xs transition ${
                      isHot
                        ? "border-[#E04F26] bg-[#E04F26]/10"
                        : "border-current/10 bg-black/[0.02] dark:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="truncate font-semibold text-[#E04F26]">
                        [§{c.chunkIndex + 1}] {c.heading}
                      </span>
                      <span className="shrink-0 opacity-65">p. {c.pageNumber}</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed opacity-85">{c.snippet}</p>
                    <p className="mt-1.5 truncate font-mono text-[10px] opacity-55">
                      {c.sourceTitle}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

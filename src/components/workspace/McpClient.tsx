"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2, Terminal, Trash2 } from "lucide-react";
import type { SessionUser } from "@/server/auth";

const MCP_TOOL_CATALOG = [
  { name: "list_folders", group: "Library", desc: "List course folders and their inherited syllabus/memory notes." },
  { name: "set_folder_context", group: "Library", desc: "Create or update folder context memory shared across guides and chats." },
  { name: "list_sources", group: "Library", desc: "Browse uploaded PDFs, notes, and readings in your library." },
  { name: "upload_source_text", group: "Library", desc: "Index new lecture notes or readings directly from your terminal." },
  { name: "search_library", group: "Search", desc: "Run hybrid semantic + keyword search across all your documents." },
  { name: "search_pack_sources", group: "Search", desc: "Search indexed passages inside a specific Study Kit with page refs." },
  { name: "list_packs", group: "Study Kits", desc: "List all your Study Kits and public examples with live URLs." },
  { name: "get_pack", group: "Study Kits", desc: "Read a kit's study guide, visual breakdown, practice exam, and cards." },
  { name: "create_pack_from_text", group: "Study Kits", desc: "Turn pasted readings or notes into a complete interactive Study Kit." },
  { name: "evaluate_explanation", group: "Active Recall", desc: "Run a Teach-It-Back (Feynman) critique against source passages." },
  { name: "get_due_reviews", group: "Active Recall", desc: "Fetch flashcards, fill-in-blanks, and questions due right now." },
  { name: "record_review", group: "Active Recall", desc: "Log your recall rating (1 to 4) and update the spaced schedule." },
  { name: "get_struggling_concepts", group: "Active Recall", desc: "See your lowest-retention concepts across courses to focus study." },
  { name: "create_share_link", group: "Sharing", desc: "Generate a forkable alnd.ai/s/... link for classmates or study groups." },
] as const;

export function McpClient({ user }: { user: SessionUser | null }) {
  const [pairing, setPairing] = useState<{ code: string; expiresAt: string } | null>(null);
  const [agents, setAgents] = useState<
    Array<{ id: string; agentName: string; deviceName: string; tokenPrefix: string; lastUsedAt: string | null }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    void fetch("/api/agent/pair")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { agents?: typeof agents } | null) => {
        if (d?.agents) setAgents(d.agents);
      });
  }, [user]);

  const handleIssueCode = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/agent/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentName: "Claude / Codex Agent" }),
      });
      const data = (await res.json()) as { pairing?: { code: string; expiresAt: string } };
      if (res.ok && data.pairing) setPairing(data.pairing);
    } finally {
      setLoading(false);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://www.alnd.ai";
  const setupPrompt = pairing
    ? `Connect to my AlignEd study workspace at ${origin}:\n1. Run: curl -sS -X POST "${origin}/api/agent/claim" -H "Content-Type: application/json" -d '{"code":"${pairing.code}","deviceName":"My AI Assistant"}'\n2. Save the returned alnd_ token and register the HTTP MCP server at ${origin}/api/mcp/mcp with header "Authorization: Bearer <token>".\n3. Call list_folders and get_struggling_concepts to confirm you are connected.`
    : "";

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#E04F26]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E04F26]">
          <Terminal className="h-3.5 w-3.5" />
          <span>HTTP MCP Server / 14 Tools</span>
        </div>
        <h1 className="font-display mt-3 text-2xl font-bold sm:text-3xl">
          Connect Claude, Cursor, or Codex to your study library
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed opacity-80">
          AlignEd exposes your folders, readings, study kits, Teach-It-Back checks, and flashcard
          schedule over MCP. Pair once and let your AI assistant upload readings, quiz you on weak
          spots, and sync progress straight back to your workspace.
        </p>
      </div>

      {/* Pairing Panel */}
      <div className="alnd-plate rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-base font-bold">One-paste pairing</h2>
        {!user ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-xl text-sm opacity-75">
              Sign in free to generate an 8-character pairing code and connect your AI assistant to
              your personal folders and flashcard schedule.
            </p>
            <Link
              href="/signin?returnTo=/mcp"
              className="alnd-keycap-primary inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold"
            >
              Sign in to pair agent
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleIssueCode()}
              className="alnd-keycap-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Terminal className="h-4 w-4" />}
              <span>Generate 8-character pairing code</span>
            </button>

            {pairing && (
              <div className="space-y-3 rounded-2xl border border-current/12 bg-black/[0.025] p-4 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs opacity-70">One-time code (valid 10 min)</span>
                  <span className="font-mono text-xl font-bold tracking-widest text-[#E04F26]">
                    {pairing.code}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(setupPrompt);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  }}
                  className="alnd-keycap-secondary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied prompt for Claude / Codex" : "Copy 1-paste setup prompt"}</span>
                </button>
                <pre className="alnd-well-dark overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
                  {setupPrompt}
                </pre>
              </div>
            )}

            {agents.length > 0 && (
              <div className="space-y-2 border-t border-current/10 pt-4">
                <p className="font-display text-xs font-bold opacity-75">
                  Connected assistants ({agents.length})
                </p>
                {agents.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-xl border border-current/10 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold">{a.agentName}</div>
                      <div className="font-mono text-[10px] opacity-65">
                        {a.tokenPrefix}... / {a.deviceName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/agent/pair?id=${encodeURIComponent(a.id)}`, {
                          method: "DELETE",
                        });
                        setAgents((prev) => prev.filter((x) => x.id !== a.id));
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tool Directory */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold">Available MCP Tools ({MCP_TOOL_CATALOG.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {MCP_TOOL_CATALOG.map((tool) => (
            <div key={tool.name} className="alnd-plate rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-xs font-semibold text-[#E04F26]">{tool.name}()</code>
                <span className="rounded bg-current/8 px-2 py-0.5 font-mono text-[10px] opacity-70">
                  {tool.group}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed opacity-80">{tool.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Brain,
  Check,
  Copy,
  FileText,
  FlaskConical,
  FolderOpen,
  GitFork,
  KeyRound,
  Link2,
  ListChecks,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Send,
  Share2,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import type { HydratedPack } from "@/server/packs";
import type { SessionUser } from "@/server/auth";
import { InteractiveLabHost } from "@/components/labs/InteractiveLabHost";
import { MathMarkdown } from "@/components/MathMarkdown";
import { ProblemSetView } from "@/components/ProblemSetView";
import { ReviewDeckView } from "@/components/ReviewDeckView";
import { InAppBrowserShield } from "@/components/InAppBrowserShield";
import { byokHeaders, loadByok, saveByok, type ByokProvider } from "@/lib/byok";
import { extractPdfInBrowser } from "@/lib/clientPdf";
import { computeConceptMastery, type FsrsState } from "@/lib/fsrs";

type StudioTab = "lab" | "guide" | "problems" | "review" | "sources";
type RightDrawer = null | "tutor" | "connect" | "account";

interface SidebarData {
  folders: Array<{
    id: string;
    parentId: string | null;
    name: string;
    slug: string;
    contextNote: string;
  }>;
  userPacks: Array<{
    id: string;
    slug: string;
    title: string;
    subject: string;
    folderId: string | null;
    status: string;
    progressPct: number;
  }>;
  flagships: Array<{
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    subject: string;
    difficulty: string;
  }>;
}

interface StudioShellProps {
  initialPack: HydratedPack | null;
  sidebar: SidebarData;
  initialUser: SessionUser | null;
  initialCompose?: boolean;
  initialDrawer?: RightDrawer;
  sharedBanner?: {
    token: string;
    permission: "view" | "interact" | "fork";
    viewsCount: number;
  } | null;
}

export function StudioShell({
  initialPack,
  sidebar,
  initialUser,
  initialCompose = false,
  initialDrawer = null,
  sharedBanner = null,
}: StudioShellProps) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [dark, setDark] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>(
    initialPack?.interactiveLabs.length ? "lab" : "guide",
  );
  const [drawer, setDrawer] = useState<RightDrawer>(initialDrawer);
  const [composeOpen, setComposeOpen] = useState(initialCompose);
  const [highlightedChunk, setHighlightedChunk] = useState<number | null>(null);
  const [conceptFilter, setConceptFilter] = useState<string | null>(null);
  const [fsrsOverrides, setFsrsOverrides] = useState<Record<string, FsrsState>>({});

  // Share state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [forking, setForking] = useState(false);

  // Composer state (5s Paste OR PDF OR URL)
  const [composeKind, setComposeKind] = useState<"paste" | "pdf" | "url">("paste");
  const [composeTitle, setComposeTitle] = useState("");
  const [composeText, setComposeText] = useState("");
  const [composeUrl, setComposeUrl] = useState("");
  const [composePdf, setComposePdf] = useState<File | null>(null);
  const [extractFigures, setExtractFigures] = useState(true);
  const [composeFolderId, setComposeFolderId] = useState<string>(sidebar.folders[0]?.id ?? "");
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState<string>("");
  const [genError, setGenError] = useState<string | null>(null);

  // Folder memory editor
  const [folders, setFolders] = useState(sidebar.folders);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNoteDraft, setFolderNoteDraft] = useState("");
  const [newFolderName, setNewFolderName] = useState("");

  // Socratic Tutor state
  const [tutorMode, setTutorMode] = useState<"socratic" | "direct">("socratic");
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Connect AI (MCP) state
  const [pairing, setPairing] = useState<{ code: string; expiresAt: string } | null>(null);
  const [agents, setAgents] = useState<
    Array<{ id: string; agentName: string; deviceName: string; tokenPrefix: string; lastUsedAt: string | null }>
  >([]);
  const [promptCopied, setPromptCopied] = useState(false);
  const [pairingLoading, setPairingLoading] = useState(false);

  // Account + Email Auth + BYOK + VIP state
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [vipCode, setVipCode] = useState("");
  const [vipMsg, setVipMsg] = useState<string | null>(null);
  const [byokProvider, setByokProvider] = useState<ByokProvider>("google");
  const [byokKey, setByokKey] = useState("");
  const [byokActive, setByokActive] = useState(false);
  const [byokMsg, setByokMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadByok();
    if (saved) {
      setByokProvider(saved.provider);
      setByokKey(saved.apiKey);
      setByokActive(true);
    }
    const savedTheme = window.localStorage.getItem("aligned_theme");
    if (savedTheme === "dark") setDark(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (composeOpen) {
        setComposeOpen(false);
      } else if (drawer) {
        setDrawer(null);
      } else if (mobileRailOpen) {
        setMobileRailOpen(false);
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [composeOpen, drawer, mobileRailOpen]);

  useEffect(() => {
    if (activeTab === "sources" && highlightedChunk !== null) {
      const el = document.getElementById(`source-chunk-${highlightedChunk}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeTab, highlightedChunk]);

  useEffect(() => {
    if (drawer === "connect" && user) {
      void fetch("/api/agent/pair")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { agents?: typeof agents } | null) => {
          if (d?.agents) setAgents(d.agents);
        });
    }
  }, [drawer, user]);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("aligned_theme", next ? "dark" : "light");
      return next;
    });
  };

  // Live concept mastery & due stats reflecting local ratings immediately
  const masteryStats = useMemo(() => {
    if (!initialPack) {
      return { dueCount: 0, avgMastery: 0, concepts: [] as ReturnType<typeof computeConceptMastery> };
    }
    const stateMap = new Map<string, FsrsState>();
    const now = new Date();
    let dueCount = 0;
    for (const item of initialPack.reviewItems) {
      const st = fsrsOverrides[item.id] ?? {
        phase: item.fsrs.phase,
        stability: item.fsrs.stability,
        difficulty: item.fsrs.difficulty,
        elapsedDays: item.fsrs.elapsedDays,
        scheduledDays: item.fsrs.scheduledDays,
        reps: item.fsrs.reps,
        lapses: item.fsrs.lapses,
        dueAt: new Date(item.fsrs.dueAt),
        lastReviewedAt: item.fsrs.lastReviewedAt ? new Date(item.fsrs.lastReviewedAt) : null,
      };
      stateMap.set(item.id, st);
      if (st.dueAt.getTime() <= now.getTime()) dueCount += 1;
    }
    const concepts = computeConceptMastery(
      initialPack.reviewItems.map((r) => ({
        id: r.id,
        conceptKey: r.conceptKey,
        conceptLabel: r.conceptLabel,
      })),
      stateMap,
      now,
    );
    const avgMastery =
      concepts.length > 0
        ? Math.round(concepts.reduce((acc, c) => acc + c.masteryPct, 0) / concepts.length)
        : 0;
    return { dueCount, avgMastery, concepts };
  }, [initialPack, fsrsOverrides]);

  // Merge local FSRS overrides back into review items so tab switching never wipes progress
  const mergedReviewItems = useMemo(() => {
    if (!initialPack) return [];
    return initialPack.reviewItems.map((item) => {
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
  }, [initialPack, fsrsOverrides]);

  const jumpToCitation = (chunkIndex: number) => {
    setHighlightedChunk(chunkIndex);
    setActiveTab("sources");
  };

  const handleGeneratePack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user && !loadByok()) {
      setDrawer("account");
      setGenError("Sign in (or add a browser API key in BYOK) to generate a custom Study Pack.");
      return;
    }

    setGenerating(true);
    setGenError(null);

    try {
      let pages: Array<{ pageNumber: number; text: string }> = [];
      let figures: Array<{
        pageNumber: number;
        label: string;
        caption: string;
        bboxJson: unknown;
        dataUrl: string;
      }> = [];

      if (composeKind === "paste") {
        if (composeText.trim().length < 60) {
          throw new Error("Paste at least one paragraph (60+ characters).");
        }
        setGenProgress("1/3 Indexing pasted reading and generating embeddings...");
        pages = [{ pageNumber: 1, text: composeText.trim() }];
      } else if (composeKind === "pdf") {
        if (!composePdf) throw new Error("Choose a PDF file first.");
        const extracted = await extractPdfInBrowser(composePdf, {
          extractFigures,
          onProgress: (m) => setGenProgress(m),
        });
        if (extracted.pages.length === 0) {
          throw new Error("No selectable text found in that PDF. Try pasting key passages instead.");
        }
        pages = extracted.pages;
        figures = extracted.figures;
        setGenProgress(
          `Extracted ${pages.length} pages${figures.length ? ` and ${figures.length} diagrams` : ""}. Synthesizing study pack...`,
        );
      } else {
        setGenProgress("1/3 Fetching public URL and indexing passages...");
      }

      const finalTitle =
        composeTitle.trim() ||
        (composeKind === "pdf" && composePdf
          ? composePdf.name.replace(/\.pdf$/i, "")
          : "Custom Study Pack");

      const res = await fetch("/api/packs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          title: finalTitle,
          folderId: composeFolderId || null,
          kind: composeKind,
          pages: composeKind === "url" ? undefined : pages,
          url: composeKind === "url" ? composeUrl.trim() : undefined,
          figures: figures.length > 0 ? figures : undefined,
        }),
      });

      const data = (await res.json()) as { slug?: string; error?: string };
      if (!res.ok || !data.slug) {
        throw new Error(data.error || "Failed to generate Study Pack.");
      }

      setComposeOpen(false);
      router.push(`/pack/${data.slug}`);
      router.refresh();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
      setGenProgress("");
    }
  };

  const handleSendTutor = async (promptOverride?: string) => {
    const content = (promptOverride ?? chatInput).trim();
    if (!content || !initialPack || chatLoading) return;

    if (!user && !loadByok()) {
      setDrawer("account");
      setChatError("Sign in or add a browser API key in BYOK to chat with the Socratic Tutor.");
      return;
    }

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
          packSlug: initialPack.slug,
          mode: tutorMode,
          messages: nextHistory,
        }),
      });
      if (!res.ok || !res.body) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || "Tutor request failed.");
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

  const handleCreateShare = async () => {
    if (!initialPack) return;
    if (!user) {
      setDrawer("account");
      return;
    }
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packId: initialPack.id, permission: "fork" }),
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
      setDrawer("account");
      return;
    }
    setForking(true);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(sharedBanner.token)}/fork`, {
        method: "POST",
      });
      const data = (await res.json()) as { slug?: string };
      if (res.ok && data.slug) {
        router.push(`/pack/${data.slug}`);
      }
    } finally {
      setForking(false);
    }
  };

  const handleIssuePairing = async () => {
    if (!user) {
      setDrawer("account");
      return;
    }
    setPairingLoading(true);
    try {
      const res = await fetch("/api/agent/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentName: "Claude / Codex Agent" }),
      });
      const data = (await res.json()) as { pairing?: { code: string; expiresAt: string } };
      if (res.ok && data.pairing) setPairing(data.pairing);
    } finally {
      setPairingLoading(false);
    }
  };

  const mcpSetupPrompt = pairing
    ? `Connect to my AlignEd study workspace at ${typeof window !== "undefined" ? window.location.origin : "https://www.alnd.ai"}:\n1. Run: curl -sS -X POST "${typeof window !== "undefined" ? window.location.origin : "https://www.alnd.ai"}/api/agent/claim" -H "Content-Type: application/json" -d '{"code":"${pairing.code}","deviceName":"My CLI Agent"}'\n2. Save the returned alnd_ token and register the HTTP MCP server at ${typeof window !== "undefined" ? window.location.origin : "https://www.alnd.ai"}/api/mcp/mcp with header "Authorization: Bearer <token>".\n3. Call list_packs and get_struggling_concepts to confirm you are connected.`
    : "";

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: authMode,
          email: emailInput,
          password: passwordInput,
          name: authMode === "signup" ? nameInput : undefined,
        }),
      });
      const data = (await res.json()) as { user?: SessionUser; error?: string };
      if (!res.ok || !data.user) {
        setAuthError(data.error || "Authentication failed.");
      } else {
        setUser(data.user);
        setPasswordInput("");
        router.refresh();
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleActivateVip = async () => {
    setVipMsg(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pass: vipCode }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      setVipMsg("VIP pass active: unlimited server-paid generations unlocked.");
      setUser((u) => (u ? { ...u, tier: "vip" } : u));
    } else {
      setVipMsg(data.error || "Invalid VIP code.");
    }
  };

  const handleSaveFolderNote = async (folderId: string) => {
    const res = await fetch("/api/folders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: folderId, contextNote: folderNoteDraft }),
    });
    if (res.ok) {
      setFolders((prev) =>
        prev.map((f) => (f.id === folderId ? { ...f, contextNote: folderNoteDraft } : f)),
      );
      setEditingFolderId(null);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !user) return;
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    const data = (await res.json()) as { folder?: SidebarData["folders"][number] };
    if (res.ok && data.folder) {
      setFolders((prev) => [...prev, data.folder!]);
      setNewFolderName("");
    }
  };

  const surfaceCls = dark
    ? "dark bg-[#0b0e14] text-[#f5f5f4]"
    : "bg-[#faf9f6] text-[#111318]";

  const railContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-6">
        {/* Brand + New Pack CTA */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-current font-mono text-xs font-bold">
                <span className={dark ? "text-[#0b0e14]" : "text-white"}>A</span>
              </span>
              <span className="text-sm font-semibold tracking-tight">AlignEd</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Paper or Obsidian surface"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/12 opacity-75 hover:opacity-100"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setComposeOpen(true);
              setMobileRailOpen(false);
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1e40af] text-xs font-medium text-white transition hover:bg-[#1e3a8a]"
          >
            <Plus className="h-4 w-4" />
            New from Paste or PDF
          </button>
        </div>

        {/* Ambient Mastery Strip (Glanceable, zero navigation) */}
        {initialPack && (
          <div className="space-y-2 border-y border-current/10 py-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] opacity-65">
              <span>Ambient Mastery</span>
              <span className="tabular-nums">{masteryStats.avgMastery}%</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setConceptFilter(null);
                setActiveTab("review");
                setMobileRailOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg border border-current/12 px-3 py-2 text-left text-xs transition hover:border-blue-600/50"
            >
              <span className="font-medium">Due for FSRS-5</span>
              <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-sky-400">
                {masteryStats.dueCount}
              </span>
            </button>

            {masteryStats.concepts.slice(0, 3).map((c) => (
              <button
                key={c.conceptKey}
                type="button"
                onClick={() => {
                  setConceptFilter(c.conceptKey);
                  setActiveTab("review");
                  setMobileRailOpen(false);
                }}
                className="flex w-full items-center justify-between px-1 py-1 text-left text-xs opacity-80 hover:opacity-100"
              >
                <span className="truncate pr-2">{c.conceptLabel}</span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-70">
                  {c.masteryPct}%
                </span>
              </button>
            ))}
          </div>
        )}

        {/* User Folders & Inherited Context Memory */}
        {user && (
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">
              Folders &amp; AI Context
            </p>
            <div className="space-y-1">
              {folders.map((f) => (
                <div key={f.id} className="rounded-lg border border-transparent hover:border-current/10">
                  <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                    <span className="flex items-center gap-2 truncate font-medium">
                      <FolderOpen className="h-3.5 w-3.5 shrink-0 opacity-65" />
                      <span className="truncate">{f.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFolderId(editingFolderId === f.id ? null : f.id);
                        setFolderNoteDraft(f.contextNote);
                      }}
                      className="font-mono text-[10px] text-blue-700 hover:underline dark:text-sky-400"
                    >
                      Memory
                    </button>
                  </div>
                  {editingFolderId === f.id && (
                    <div className="space-y-2 px-2 pb-2">
                      <textarea
                        rows={3}
                        value={folderNoteDraft}
                        onChange={(e) => setFolderNoteDraft(e.target.value)}
                        placeholder="Course context inherited by packs and tutor chats in this folder..."
                        className="w-full rounded border border-current/15 bg-transparent p-2 text-[11px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveFolderNote(f.id)}
                        className="h-7 rounded bg-blue-700 px-2.5 text-[11px] font-medium text-white"
                      >
                        Save Context
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New folder..."
                className="h-8 min-w-0 flex-1 rounded-md border border-current/12 bg-transparent px-2.5 text-xs outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => void handleCreateFolder()}
                className="h-8 rounded-md border border-current/15 px-2.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {/* User Study Packs */}
        {sidebar.userPacks.length > 0 && (
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">
              Your Study Packs
            </p>
            {sidebar.userPacks.map((p) => {
              const active = initialPack?.slug === p.slug;
              return (
                <Link
                  key={p.id}
                  href={`/pack/${p.slug}`}
                  onClick={() => setMobileRailOpen(false)}
                  className={`block rounded-lg px-2.5 py-2 text-xs transition ${
                    active
                      ? "bg-blue-700/12 font-semibold text-blue-800 dark:bg-sky-400/15 dark:text-sky-300"
                      : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
                  }`}
                >
                  <div className="truncate">{p.title}</div>
                  <div className="mt-0.5 font-mono text-[10px] opacity-65">{p.subject}</div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Flagship Open Courses */}
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">
            Free Open Courses
          </p>
          {sidebar.flagships.map((p) => {
            const active = initialPack?.slug === p.slug;
            return (
              <Link
                key={p.id}
                href={`/pack/${p.slug}`}
                onClick={() => setMobileRailOpen(false)}
                className={`block rounded-lg px-2.5 py-2 text-xs transition ${
                  active
                    ? "bg-blue-700/12 font-semibold text-blue-800 dark:bg-sky-400/15 dark:text-sky-300"
                    : "opacity-80 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
                }`}
              >
                <div className="truncate">{p.title}</div>
                <div className="mt-0.5 font-mono text-[10px] opacity-65">{p.subject}</div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Rail Actions */}
      <div className="mt-6 space-y-1.5 border-t border-current/10 pt-3">
        <button
          type="button"
          onClick={() => {
            setDrawer("connect");
            setMobileRailOpen(false);
          }}
          className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium opacity-85 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
        >
          <Terminal className="h-3.5 w-3.5" />
          Connect Your AI (MCP)
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawer("account");
            setMobileRailOpen(false);
          }}
          className="flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium opacity-85 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
        >
          <span className="flex items-center gap-2 truncate">
            <User className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{user ? user.name : "Sign In / API Key"}</span>
          </span>
          {byokActive && (
            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">BYOK</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen transition-colors ${surfaceCls}`}>
      <div className="flex min-h-screen">
        {/* Desktop Left Rail */}
        <aside className="hidden w-64 shrink-0 border-r border-current/10 lg:block">
          <div className="sticky top-0 h-screen">{railContent}</div>
        </aside>

        {/* Mobile Left Rail Drawer */}
        {mobileRailOpen && (
          <div role="dialog" aria-modal="true" aria-label="Course navigation" className="fixed inset-0 z-50 flex lg:hidden">
            <div className={`w-72 border-r border-current/10 ${surfaceCls}`}>{railContent}</div>
            <button
              type="button"
              aria-label="Close navigation"
              className="flex-1 bg-black/45"
              onClick={() => setMobileRailOpen(false)}
            />
          </div>
        )}

        {/* Main Center Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Shared Pack Banner */}
          {sharedBanner && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-600/25 bg-blue-600/10 px-4 py-2.5 text-xs sm:px-6">
              <span>
                Shared Course Pack · {sharedBanner.viewsCount} views ·{" "}
                {sharedBanner.permission === "fork"
                  ? "Interact freely or fork a personal copy."
                  : "Interactive read-only preview."}
              </span>
              {sharedBanner.permission === "fork" && (
                <button
                  type="button"
                  disabled={forking}
                  onClick={() => void handleForkShared()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-700 px-3 font-medium text-white hover:bg-blue-800"
                >
                  {forking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitFork className="h-3.5 w-3.5" />}
                  Fork into My Library
                </button>
              )}
            </div>
          )}

          {/* Top Action Bar */}
          <header
            className={`sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-current/10 px-4 backdrop-blur-md sm:px-6 ${
              dark ? "bg-[#0b0e14]/92" : "bg-[#faf9f6]/92"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileRailOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-current/12 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] opacity-60">
                  {initialPack ? `${initialPack.subject} · ${initialPack.difficulty}` : "AlignEd Studio"}
                </p>
                <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                  {initialPack ? initialPack.title : "Select or Create a Study Pack"}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {initialPack && (
                <>
                  <button
                    type="button"
                    aria-label={shareCopied ? "Share link copied" : "Share study pack"}
                    title="Share study pack"
                    onClick={() => void handleCreateShare()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-current/14 px-3 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 sm:h-9"
                  >
                    {shareCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{shareCopied ? "Link Copied" : "Share"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle Socratic Tutor"
                    title="Toggle Socratic Tutor"
                    onClick={() => setDrawer(drawer === "tutor" ? null : "tutor")}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition sm:h-9 ${
                      drawer === "tutor"
                        ? "bg-blue-700 text-white"
                        : "border border-current/14 hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Socratic Tutor</span>
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Connect AI via MCP"
                title="Connect AI via MCP"
                onClick={() => setDrawer(drawer === "connect" ? null : "connect")}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-current/14 px-3 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 sm:h-9"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Connect AI</span>
              </button>
            </div>
          </header>

          {shareUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-600/25 bg-emerald-500/10 px-4 py-2 font-mono text-xs sm:px-6">
              <span className="truncate">Shareable fork link: {shareUrl}</span>
              <button
                type="button"
                onClick={() => setShareUrl(null)}
                className="opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Main Content Body */}
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
            {initialPack ? (
              <div className="space-y-6">
                {/* Segmented Modality Bar */}
                <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-current/10 pb-2.5">
                  {(
                    [
                      { id: "lab" as StudioTab, label: "Interactive Lab", shortLabel: "Lab", icon: FlaskConical, show: initialPack.interactiveLabs.length > 0 },
                      { id: "guide" as StudioTab, label: "Cited Study Guide", shortLabel: "Guide", icon: BookOpen, show: Boolean(initialPack.studyGuide) },
                      { id: "problems" as StudioTab, label: "Worked Problems", shortLabel: "Problems", icon: ListChecks, show: Boolean(initialPack.problemSet) },
                      { id: "review" as StudioTab, label: `Spaced Review (${masteryStats.dueCount})`, shortLabel: `Review (${masteryStats.dueCount})`, icon: Brain, show: initialPack.reviewItems.length > 0 },
                      { id: "sources" as StudioTab, label: `Sources (${initialPack.sourceChunks.length})`, shortLabel: `Sources (${initialPack.sourceChunks.length})`, icon: FileText, show: true },
                    ] as const
                  )
                    .filter((t) => t.show)
                    .map((tab) => {
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition sm:px-3.5 ${
                            active
                              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-950"
                              : "opacity-75 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span className="sm:hidden">{tab.shortLabel}</span>
                          <span className="hidden sm:inline">{tab.label}</span>
                        </button>
                      );
                    })}
                </div>

                {/* Tab Views */}
                {activeTab === "lab" && initialPack.interactiveLabs.length > 0 && (
                  <div className="space-y-8">
                    {initialPack.interactiveLabs.map((lab, idx) => (
                      <InteractiveLabHost key={idx} lab={lab} />
                    ))}
                  </div>
                )}

                {activeTab === "guide" && initialPack.studyGuide && (
                  <div className="space-y-6">
                    <div className="border-b border-current/10 pb-5">
                      <MathMarkdown
                        content={initialPack.studyGuide.overview}
                        className="text-sm leading-relaxed opacity-85"
                      />
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {initialPack.studyGuide.keyConcepts.map((kc) => (
                          <button
                            key={kc.key}
                            type="button"
                            onClick={() => {
                              setConceptFilter(kc.key);
                              setActiveTab("review");
                            }}
                            className="rounded-lg border border-current/12 p-3 text-left transition hover:border-blue-600/50"
                          >
                            <div className="font-mono text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                              {kc.label}
                            </div>
                            <p className="mt-1 text-xs opacity-80">
                              <MathMarkdown inline content={kc.oneLine} />
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {initialPack.figures.length > 0 && (
                      <div className="space-y-3 border-b border-current/10 pb-6">
                        <p className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-65">
                          Extracted Source Figures
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {initialPack.figures.map((fig) => (
                            <figure key={fig.id} className="overflow-hidden rounded-xl border border-current/12">
                              <img
                                src={fig.dataUrl}
                                alt={fig.label}
                                className="max-h-64 w-full object-contain bg-white p-2"
                              />
                              <figcaption className="border-t border-current/10 px-3 py-2 text-xs">
                                <span className="font-semibold">{fig.label}</span> (p. {fig.pageNumber})
                                {fig.caption && <span className="block opacity-75">{fig.caption}</span>}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-8">
                      {initialPack.studyGuide.sections.map((sec) => (
                        <section key={sec.id} className="space-y-2.5">
                          <h2 className="text-lg font-semibold tracking-tight">{sec.heading}</h2>
                          <MathMarkdown
                            content={sec.bodyMarkdown}
                            onCitationClick={jumpToCitation}
                            className="text-sm leading-relaxed opacity-90"
                          />
                          <p className="border-l-2 border-blue-700 pl-3 text-xs font-medium text-blue-700 dark:border-sky-400 dark:text-sky-300">
                            Takeaway: <MathMarkdown inline content={sec.takeaway} />
                          </p>
                        </section>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === "problems" && initialPack.problemSet && (
                  <ProblemSetView
                    data={initialPack.problemSet}
                    packSlug={initialPack.slug}
                    onCitationClick={jumpToCitation}
                  />
                )}

                {activeTab === "review" && (
                  <ReviewDeckView
                    items={mergedReviewItems}
                    conceptFilter={conceptFilter}
                    enableKeyboardShortcuts={!drawer && !composeOpen && !mobileRailOpen}
                    onClearFilter={() => setConceptFilter(null)}
                    onReviewRecorded={(itemId, next) => {
                      setFsrsOverrides((prev) => ({ ...prev, [itemId]: next }));
                    }}
                  />
                )}

                {activeTab === "sources" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs opacity-70">
                        Every citation chip in the Study Guide, Problem Set, and Socratic Tutor maps
                        directly to an indexed source passage below.
                      </p>
                      {highlightedChunk !== null && (
                        <button
                          type="button"
                          onClick={() => setHighlightedChunk(null)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-blue-600/35 bg-blue-600/10 px-2.5 font-mono text-[11px] text-blue-700 dark:text-sky-300"
                        >
                          Showing cited passage [§{highlightedChunk + 1}] · Clear
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-current/10 border-y border-current/10">
                      {initialPack.sourceChunks.map((chunk) => {
                        const isHit = highlightedChunk === chunk.chunkIndex;
                        return (
                          <div
                            key={chunk.id}
                            id={`source-chunk-${chunk.chunkIndex}`}
                            className={`py-4 transition ${
                              isHit ? "bg-blue-600/10 px-3 ring-1 ring-blue-600/40" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between font-mono text-[11px] opacity-70">
                              <span className="font-semibold text-blue-700 dark:text-sky-400">
                                [§{chunk.chunkIndex + 1}] {chunk.heading}
                              </span>
                              <span>Page {chunk.pageNumber}</span>
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed opacity-85">
                              {chunk.content}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center">
                <h2 className="text-xl font-semibold">Open a flagship course or create a new pack</h2>
                <p className="mt-2 text-sm opacity-75">
                  Paste a confusing paragraph, drop a textbook PDF, or pick a flagship course from the left rail.
                </p>
              </div>
            )}
          </main>
        </div>

        {/* Right Slide-Over Drawer (Socratic Tutor | Connect AI | Account & BYOK) */}
        {drawer && (
          <>
            <button
              type="button"
              aria-label="Close drawer backdrop"
              onClick={() => setDrawer(null)}
              className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[1px]"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={
                drawer === "tutor"
                  ? "Grounded Socratic Tutor"
                  : drawer === "connect"
                    ? "Connect Your AI (MCP)"
                    : "Account, Quota and API Key"
              }
              className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-current/12 shadow-2xl ${
                dark ? "bg-[#0b0e14] text-[#f5f5f4]" : "bg-[#faf9f6] text-[#111318]"
              }`}
            >
            <div className="flex h-14 items-center justify-between border-b border-current/10 px-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em]">
                {drawer === "tutor"
                  ? "Grounded Socratic Tutor"
                  : drawer === "connect"
                    ? "Connect Your AI (MCP)"
                    : "Account, Quota & BYOK"}
              </span>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setDrawer(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawer === "tutor" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex items-center justify-between border-b border-current/10 px-4 py-2.5 text-xs">
                  <span className="opacity-70">Pedagogy mode:</span>
                  <div className="inline-flex rounded-md border border-current/15 p-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTutorMode("socratic")}
                      className={`rounded px-2.5 py-1 ${
                        tutorMode === "socratic" ? "bg-blue-700 text-white" : "opacity-75"
                      }`}
                    >
                      Socratic Hints
                    </button>
                    <button
                      type="button"
                      onClick={() => setTutorMode("direct")}
                      className={`rounded px-2.5 py-1 ${
                        tutorMode === "direct" ? "bg-blue-700 text-white" : "opacity-75"
                      }`}
                    >
                      Direct Explain
                    </button>
                  </div>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {chatMessages.length === 0 && (
                    <div className="space-y-3 text-xs opacity-80">
                      <p>
                        Ask anything about <strong>{initialPack?.title}</strong>. Answers cite exact
                        passages and inherit your folder context memory.
                      </p>
                      <div className="space-y-1.5">
                        {[
                          "Quiz me on the single hardest concept here without giving away the answer.",
                          "Walk me through the intuition behind the main equation step by step.",
                          "Give me a fresh real-world counterexample to test my understanding.",
                        ].map((q, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void handleSendTutor(q)}
                            className="block w-full rounded-lg border border-current/12 px-3 py-2 text-left hover:border-blue-600/50"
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
                      className={`rounded-xl px-3.5 py-2.5 text-sm ${
                        m.role === "user"
                          ? "ml-8 bg-blue-700 text-white"
                          : "mr-4 border border-current/12 bg-black/[0.025] dark:bg-white/[0.04]"
                      }`}
                    >
                      <MathMarkdown
                        content={m.content || "..."}
                        onCitationClick={jumpToCitation}
                      />
                    </div>
                  ))}
                  {chatError && (
                    <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                      {chatError}
                    </p>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendTutor();
                  }}
                  className="flex gap-2 border-t border-current/10 p-3"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask a question or test your intuition..."
                    className="h-10 min-w-0 flex-1 rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading}
                    aria-label="Send message"
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </form>
              </div>
            )}

            {drawer === "connect" && (
              <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
                <p className="leading-relaxed opacity-85">
                  Connect Claude Code, Claude Desktop, Codex, or Antigravity to your AlignEd library
                  via MCP. Your agent can ingest notes, check your weakest FSRS-5 concepts, quiz
                  you, and share study packs.
                </p>

                {!user ? (
                  <div className="rounded-xl border border-current/14 p-4">
                    <p className="text-xs opacity-80">Sign in first to generate a pairing code for your AI agent.</p>
                    <button
                      type="button"
                      onClick={() => setDrawer("account")}
                      className="mt-3 h-10 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white"
                    >
                      Sign In to Pair Agent
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={pairingLoading}
                      onClick={() => void handleIssuePairing()}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      {pairingLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      Generate 8-Character Pairing Code
                    </button>

                    {pairing && (
                      <div className="space-y-3 rounded-xl border border-current/15 bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] uppercase tracking-wider opacity-65">
                            One-time code (10 min)
                          </span>
                          <span className="font-mono text-lg font-bold tracking-widest text-blue-700 dark:text-sky-400">
                            {pairing.code}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(mcpSetupPrompt);
                            setPromptCopied(true);
                            setTimeout(() => setPromptCopied(false), 2500);
                          }}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 text-xs font-medium text-white dark:bg-white dark:text-neutral-950"
                        >
                          {promptCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {promptCopied
                            ? "Copied setup prompt for Claude / Codex"
                            : "Copy 1-Paste Setup Prompt for Claude / Codex"}
                        </button>
                        <pre className="max-h-40 overflow-auto rounded-lg bg-[#0b0e14] p-3 font-mono text-[11px] text-neutral-300">
                          {mcpSetupPrompt}
                        </pre>
                      </div>
                    )}

                    <div className="space-y-2 border-t border-current/10 pt-4">
                      <p className="font-mono text-[11px] uppercase tracking-wider opacity-65">
                        Connected Agents ({agents.length})
                      </p>
                      {agents.length === 0 ? (
                        <p className="text-xs opacity-65">No connected agents yet.</p>
                      ) : (
                        agents.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between rounded-lg border border-current/12 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-medium">{a.agentName}</div>
                              <div className="font-mono text-[10px] opacity-65">
                                {a.tokenPrefix}... · {a.deviceName}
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
                              className="inline-flex h-8 items-center gap-1 rounded px-2 text-rose-600 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Revoke
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {drawer === "account" && (
              <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
                <InAppBrowserShield />

                {user ? (
                  <div className="space-y-4 rounded-xl border border-current/14 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold">{user.name}</p>
                        <p className="font-mono text-xs opacity-70">{user.email}</p>
                      </div>
                      <span className="rounded border border-blue-600/35 bg-blue-600/10 px-2 py-0.5 font-mono text-[11px] uppercase text-blue-700 dark:text-sky-300">
                        {user.tier}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <div className="rounded-lg border border-current/10 p-2.5">
                        <div className="text-[10px] uppercase opacity-65">Free Packs Used</div>
                        <div className="mt-0.5 font-semibold tabular-nums">
                          {user.packsGenerated} / {user.tier === "vip" ? "∞" : "3"}
                        </div>
                      </div>
                      <div className="rounded-lg border border-current/10 p-2.5">
                        <div className="text-[10px] uppercase opacity-65">Tutor / Grade Turns</div>
                        <div className="mt-0.5 font-semibold tabular-nums">
                          {user.tutorTurnsUsed} / {user.tier === "vip" ? "∞" : "30"}
                        </div>
                      </div>
                    </div>

                    {user.tier !== "vip" && (
                      <div className="space-y-2 border-t border-current/10 pt-3">
                        <label className="block font-mono text-[11px] uppercase opacity-65">
                          VIP Pass Code
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={vipCode}
                            onChange={(e) => setVipCode(e.target.value)}
                            placeholder="Enter VIP pass code..."
                            className="h-9 min-w-0 flex-1 rounded-lg border border-current/15 bg-transparent px-3 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleActivateVip()}
                            className="h-9 rounded-lg bg-neutral-900 px-3 text-xs font-medium text-white dark:bg-white dark:text-neutral-950"
                          >
                            Apply
                          </button>
                        </div>
                        {vipMsg && <p className="text-xs text-blue-700 dark:text-sky-400">{vipMsg}</p>}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/auth/session", { method: "DELETE" });
                        setUser(null);
                        router.refresh();
                      }}
                      className="inline-flex h-9 items-center gap-1.5 text-xs text-rose-600 hover:underline"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <a
                      href={`/api/auth/google?returnTo=${encodeURIComponent(
                        initialPack ? `/pack/${initialPack.slug}` : "/studio",
                      )}`}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
                    >
                      Continue with Google (Any Account)
                    </a>

                    <div className="flex items-center gap-3 text-xs opacity-50">
                      <span className="h-px flex-1 bg-current" />
                      <span>or email</span>
                      <span className="h-px flex-1 bg-current" />
                    </div>

                    <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3">
                      <div className="flex gap-2 font-mono text-xs">
                        <button
                          type="button"
                          onClick={() => setAuthMode("signin")}
                          className={`flex-1 rounded-md border py-1.5 ${
                            authMode === "signin" ? "border-blue-600 font-semibold" : "border-current/12 opacity-65"
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => setAuthMode("signup")}
                          className={`flex-1 rounded-md border py-1.5 ${
                            authMode === "signup" ? "border-blue-600 font-semibold" : "border-current/12 opacity-65"
                          }`}
                        >
                          Create Account
                        </button>
                      </div>
                      {authMode === "signup" && (
                        <input
                          type="text"
                          required
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Your name"
                          className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none"
                        />
                      )}
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@university.edu or gmail.com"
                        className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Password (8+ characters)"
                        className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none"
                      />
                      {authError && <p className="text-xs text-rose-600">{authError}</p>}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="h-10 w-full rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
                      >
                        {authBusy ? "Working..." : authMode === "signup" ? "Create Free Account" : "Sign In"}
                      </button>
                    </form>
                  </div>
                )}

                {/* Browser-Only BYOK Panel */}
                <div className="space-y-3 border-t border-current/12 pt-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider">
                    <KeyRound className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Browser-Only API Key (BYOK)
                  </div>
                  <p className="text-xs leading-relaxed opacity-75">
                    Stored strictly in your browser&apos;s localStorage and sent per request over HTTPS.
                    Never saved to AlignEd&apos;s database. Unlocks unlimited generations and tutor turns.
                  </p>
                  <select
                    value={byokProvider}
                    onChange={(e) => setByokProvider(e.target.value as ByokProvider)}
                    className="h-10 w-full rounded-lg border border-current/15 bg-white px-3 text-xs text-[#111318] outline-none dark:bg-[#111622] dark:text-[#f5f5f4]"
                  >
                    <option value="google">Google Gemini (gemini-3.5-flash-lite)</option>
                    <option value="openai">OpenAI (gpt-4.1-mini)</option>
                    <option value="anthropic">Anthropic (claude-sonnet-4-5)</option>
                  </select>
                  <input
                    type="password"
                    value={byokKey}
                    onChange={(e) => {
                      setByokKey(e.target.value);
                      setByokMsg(null);
                    }}
                    placeholder="Paste your API key..."
                    className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 font-mono text-xs outline-none"
                  />
                  {byokMsg && (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {byokMsg}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (byokKey.trim().length >= 16) {
                          saveByok({ provider: byokProvider, apiKey: byokKey.trim() });
                          setByokActive(true);
                          setByokMsg("API key saved locally in this browser only.");
                        } else {
                          setByokMsg("Enter a valid API key (16+ characters).");
                        }
                      }}
                      className="h-10 flex-1 rounded-lg bg-emerald-700 text-xs font-medium text-white hover:bg-emerald-800"
                    >
                      Save Key Locally
                    </button>
                    {byokActive && (
                      <button
                        type="button"
                        onClick={() => {
                          saveByok(null);
                          setByokKey("");
                          setByokActive(false);
                          setByokMsg("Local API key cleared.");
                        }}
                        className="h-10 rounded-lg border border-current/15 px-3 text-xs"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </aside>
          </>
        )}
      </div>

      {/* New Study Pack Composer Modal (5s Paste | Browser PDF + Vision Figures | URL) */}
      {composeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Grounded Study Pack"
          onClick={() => setComposeOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-2xl border border-current/15 p-6 shadow-2xl ${surfaceCls}`}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-blue-700 dark:text-sky-400">
                  Create Grounded Study Pack
                </p>
                <h2 className="text-lg font-semibold tracking-tight">
                  Paste a reading in 5 seconds or drop a full PDF
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setComposeOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleGeneratePack(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-current/12 p-1 font-mono text-xs">
                {(
                  [
                    { id: "paste" as const, label: "Paste Text", icon: FileText },
                    { id: "pdf" as const, label: "Upload PDF", icon: Upload },
                    { id: "url" as const, label: "Import URL", icon: Link2 },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setComposeKind(m.id)}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-md transition ${
                        composeKind === m.id
                          ? "bg-blue-700 font-semibold text-white"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div className={folders.length > 0 ? "grid gap-3 sm:grid-cols-2" : "block"}>
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase opacity-65">Title</label>
                  <input
                    type="text"
                    required={composeKind !== "pdf"}
                    value={composeTitle}
                    onChange={(e) => setComposeTitle(e.target.value)}
                    placeholder="e.g. Week 4: Oligopoly & Cournot Competition"
                    className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                {folders.length > 0 && (
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase opacity-65">
                      Course Folder (inherits context)
                    </label>
                    <select
                      value={composeFolderId}
                      onChange={(e) => setComposeFolderId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-current/15 bg-white px-3 text-sm text-[#111318] outline-none dark:bg-[#111622] dark:text-[#f5f5f4]"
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

              {composeKind === "paste" && (
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase opacity-65">
                    Reading, Lecture Notes, or Confusing Passage
                  </label>
                  <textarea
                    rows={7}
                    required
                    value={composeText}
                    onChange={(e) => setComposeText(e.target.value)}
                    placeholder="Paste paragraphs, derivations, or lecture notes here..."
                    className="w-full rounded-lg border border-current/15 bg-transparent p-3 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              )}

              {composeKind === "pdf" && (
                <div className="space-y-3 rounded-xl border border-dashed border-current/25 p-5">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setComposePdf(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs"
                  />
                  <p className="text-xs opacity-70">
                    Parsed locally in your browser with pdfjs-dist so even large 40MB textbooks work
                    smoothly with zero upload timeouts.
                  </p>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={extractFigures}
                      onChange={(e) => setExtractFigures(e.target.checked)}
                      className="h-4 w-4 accent-blue-700"
                    />
                    Auto-detect and crop diagrams / charts with Gemini Vision
                  </label>
                </div>
              )}

              {composeKind === "url" && (
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase opacity-65">
                    Public Article or Course Notes URL
                  </label>
                  <input
                    type="url"
                    required
                    value={composeUrl}
                    onChange={(e) => setComposeUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-10 w-full rounded-lg border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              )}

              {genProgress && (
                <div className="flex items-center gap-2.5 rounded-lg border border-blue-600/30 bg-blue-600/10 px-3.5 py-2.5 font-mono text-xs text-blue-800 dark:text-sky-300">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  <span>{genProgress}</span>
                </div>
              )}

              {genError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  {genError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {!user && !byokActive ? (
                  <p className="font-mono text-[11px] opacity-65">
                    Free account includes 3 custom packs (sign in on submit or use BYOK).
                  </p>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="h-10 rounded-lg border border-current/15 px-4 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {generating ? "Generating Pack..." : "Build Study Pack"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

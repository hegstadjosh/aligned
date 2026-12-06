"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  ChevronRight,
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
import { BrandMark } from "@/components/BrandMark";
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
  const [composeStep, setComposeStep] = useState<1 | 2>(1);
  const [highlightedChunk, setHighlightedChunk] = useState<number | null>(null);
  const [conceptFilter, setConceptFilter] = useState<string | null>(null);
  const [fsrsOverrides, setFsrsOverrides] = useState<Record<string, FsrsState>>({});

  // Share state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [forking, setForking] = useState(false);

  // Composer state (1-decision-per-screen wizard)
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

  const openComposer = () => {
    setComposeStep(1);
    setGenError(null);
    setComposeOpen(true);
    setMobileRailOpen(false);
  };

  const masteryStats = useMemo(() => {
    if (!initialPack) {
      return {
        dueCount: 0,
        avgMastery: 0,
        reviewedCount: 0,
        concepts: [] as ReturnType<typeof computeConceptMastery>,
      };
    }
    const stateMap = new Map<string, FsrsState>();
    const now = new Date();
    let dueCount = 0;
    let reviewedCount = 0;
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
      if (st.reps > 0) reviewedCount += 1;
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
    return { dueCount, avgMastery, reviewedCount, concepts };
  }, [initialPack, fsrsOverrides]);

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
        setGenProgress("Step 1/3: Indexing reading passages and embeddings...");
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
          `Extracted ${pages.length} pages${figures.length ? ` and ${figures.length} diagrams` : ""}. Building study pack...`,
        );
      } else {
        setGenProgress("Step 1/3: Fetching public URL and indexing passages...");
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
    ? "dark bg-[#0B0F15] text-[#F1F5F9]"
    : "bg-[#F3F5F8] text-[#0E131B]";

  const railBg = dark
    ? "bg-[#080B10] border-white/10"
    : "bg-[#EAEFF5] border-[#0E131B]/10";

  const railContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-5">
        {/* Brand + Surface Mode Keycap */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center">
              <BrandMark size="sm" inverted={dark} />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to Drafting Vellum light theme" : "Switch to Oscilloscope Slate dark theme"}
              title={dark ? "Drafting Vellum (Light)" : "Oscilloscope Slate (Dark)"}
              className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-lg"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-[#4A5565]" />}
            </button>
          </div>

          <button
            type="button"
            onClick={openComposer}
            className="alnd-keycap-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>New Study Pack</span>
          </button>
        </div>

        {/* Visual Mastery Gauge Card */}
        {initialPack && (
          <div className="alnd-plate space-y-3 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-semibold">Mastery gauge</span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#E04F26]">
                {masteryStats.reviewedCount > 0 ? `${masteryStats.avgMastery}%` : "Ready"}
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-current/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E04F26] to-[#2DD4A0] transition-all duration-300"
                style={{ width: `${Math.max(masteryStats.reviewedCount > 0 ? 8 : 0, masteryStats.avgMastery)}%` }}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setConceptFilter(null);
                setActiveTab("review");
                setMobileRailOpen(false);
              }}
              className="alnd-keycap-secondary flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium"
            >
              <span>Review queue</span>
              <span className="rounded-md bg-[#E04F26]/14 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#E04F26]">
                {masteryStats.dueCount} due
              </span>
            </button>

            <div className="space-y-2 pt-0.5">
              {masteryStats.concepts.slice(0, 3).map((c) => (
                <button
                  key={c.conceptKey}
                  type="button"
                  onClick={() => {
                    setConceptFilter(c.conceptKey);
                    setActiveTab("review");
                    setMobileRailOpen(false);
                  }}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate pr-2 font-medium text-[#0E131B] opacity-85 group-hover:text-[#E04F26] group-hover:opacity-100 dark:text-slate-200">
                      {c.conceptLabel}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#4A5565] dark:text-slate-400">
                      {c.masteryPct > 0 ? `${c.masteryPct}%` : "New"}
                    </span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-current/10">
                    <div
                      className="h-full rounded-full bg-[#0D8A6A] dark:bg-emerald-400"
                      style={{ width: `${c.masteryPct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* User Folders & Inherited Context Memory */}
        {user && (
          <div className="space-y-2">
            <p className="px-1 font-display text-xs font-semibold opacity-70">Course folders</p>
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
                      className="font-mono text-[10px] font-semibold text-[#E04F26] hover:underline"
                    >
                      Context
                    </button>
                  </div>
                  {editingFolderId === f.id && (
                    <div className="space-y-2 px-2 pb-2">
                      <textarea
                        rows={3}
                        value={folderNoteDraft}
                        onChange={(e) => setFolderNoteDraft(e.target.value)}
                        placeholder="Course context inherited by packs and tutor chats in this folder..."
                        className="w-full rounded-lg border border-current/15 bg-transparent p-2 text-[11px] outline-none focus:border-[#E04F26]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveFolderNote(f.id)}
                        className="alnd-keycap-primary h-7 rounded-lg px-2.5 text-[11px] font-semibold"
                      >
                        Save context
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
                className="h-8 min-w-0 flex-1 rounded-lg border border-current/12 bg-white/60 px-2.5 text-xs outline-none focus:border-[#E04F26] dark:bg-white/5"
              />
              <button
                type="button"
                onClick={() => void handleCreateFolder()}
                className="alnd-keycap-secondary h-8 rounded-lg px-2.5 text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {/* User Study Packs */}
        {sidebar.userPacks.length > 0 && (
          <div className="space-y-1.5">
            <p className="px-1 font-display text-xs font-semibold opacity-70">Your study packs</p>
            {sidebar.userPacks.map((p) => {
              const active = initialPack?.slug === p.slug;
              return (
                <Link
                  key={p.id}
                  href={`/pack/${p.slug}`}
                  onClick={() => setMobileRailOpen(false)}
                  className={`relative block rounded-xl px-3 py-2.5 text-xs transition ${
                    active
                      ? "alnd-pill-active font-semibold"
                      : "opacity-80 hover:bg-black/[0.04] hover:opacity-100 dark:hover:bg-white/[0.05]"
                  }`}
                >
                  {active && (
                    <span className="absolute inset-y-2 left-1 w-1 rounded-full bg-[#E04F26]" />
                  )}
                  <div className="truncate pl-1.5">{p.title}</div>
                  <div className="mt-0.5 pl-1.5 font-mono text-[10px] opacity-65">{p.subject}</div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Flagship Open Courses */}
        <div className="space-y-1.5">
          <p className="px-1 font-display text-xs font-semibold text-[#4A5565] dark:text-slate-400">
            Open courses
          </p>
          {sidebar.flagships.map((p) => {
            const active = initialPack?.slug === p.slug;
            return (
              <Link
                key={p.id}
                href={`/pack/${p.slug}`}
                onClick={() => setMobileRailOpen(false)}
                className={`relative block rounded-xl px-3 py-2.5 text-xs transition ${
                  active
                    ? "alnd-pill-active font-semibold"
                    : "text-[#0E131B]/85 hover:bg-black/[0.04] hover:text-[#0E131B] dark:text-slate-200/85 dark:hover:bg-white/[0.05] dark:hover:text-white"
                }`}
              >
                {active && (
                  <span className="absolute inset-y-2 left-1 w-1 rounded-full bg-[#E04F26]" />
                )}
                <div className="line-clamp-2 pl-1.5 leading-snug">{p.title}</div>
                <div className="mt-1 pl-1.5 font-mono text-[10px] text-[#4A5565] dark:text-slate-400">
                  {p.subject}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Rail Controls (Connect AI only inside mobile drawer to avoid duplicating header button on desktop) */}
      <div className="mt-6 space-y-2 border-t border-current/10 pt-3.5">
        <button
          type="button"
          onClick={() => {
            setDrawer("connect");
            setMobileRailOpen(false);
          }}
          className="alnd-keycap-secondary flex h-9 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold lg:hidden"
        >
          <Terminal className="h-3.5 w-3.5 text-[#E04F26]" />
          <span>Connect AI (MCP)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawer("account");
            setMobileRailOpen(false);
          }}
          className="alnd-keycap-secondary flex h-9 w-full items-center justify-between rounded-xl px-3 text-xs font-semibold"
        >
          <span className="flex items-center gap-2 truncate">
            <User className="h-3.5 w-3.5 shrink-0 opacity-75" />
            <span className="truncate">{user ? user.name : "Sign in / API key"}</span>
          </span>
          {byokActive && (
            <span className="font-mono text-[10px] font-bold text-[#0D8A6A] dark:text-emerald-400">
              BYOK
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen transition-colors ${surfaceCls}`}>
      <div className="flex min-h-screen">
        {/* Desktop Left Workbench Rail */}
        <aside className={`hidden w-[272px] shrink-0 border-r lg:block ${railBg}`}>
          <div className="sticky top-0 h-screen">{railContent}</div>
        </aside>

        {/* Mobile Left Rail Drawer */}
        {mobileRailOpen && (
          <div role="dialog" aria-modal="true" aria-label="Course navigation" className="fixed inset-0 z-50 flex lg:hidden">
            <div className={`w-72 border-r ${railBg}`}>{railContent}</div>
            <button
              type="button"
              aria-label="Close navigation"
              className="flex-1 bg-black/45 backdrop-blur-[1px]"
              onClick={() => setMobileRailOpen(false)}
            />
          </div>
        )}

        {/* Main Center Drafting Canvas */}
        <div className="alnd-grid-canvas flex min-w-0 flex-1 flex-col">
          {/* Shared Pack Banner */}
          {sharedBanner && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E04F26]/25 bg-[#E04F26]/10 px-4 py-2.5 text-xs sm:px-6">
              <span>
                Shared study pack ({sharedBanner.viewsCount} views):{" "}
                {sharedBanner.permission === "fork"
                  ? "Interact freely or fork a personal copy."
                  : "Interactive read-only preview."}
              </span>
              {sharedBanner.permission === "fork" && (
                <button
                  type="button"
                  disabled={forking}
                  onClick={() => void handleForkShared()}
                  className="alnd-keycap-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold"
                >
                  {forking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitFork className="h-3.5 w-3.5" />}
                  Fork into library
                </button>
              )}
            </div>
          )}

          {/* Top Instrument Action Bar */}
          <header
            className={`sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-xl sm:px-6 ${
              dark
                ? "border-white/10 bg-[#0B0F15]/88"
                : "border-[#0E131B]/10 bg-[#F3F5F8]/88"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileRailOpen(true)}
                className="alnd-keycap-secondary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] font-medium text-[#E04F26]">
                  {initialPack ? `${initialPack.subject} / ${initialPack.difficulty}` : "AlignEd Studio"}
                </p>
                <h1 className="font-display truncate text-sm font-bold sm:text-lg">
                  {initialPack ? initialPack.title : "Select or create a study pack"}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {initialPack && (
                <>
                  <button
                    type="button"
                    aria-label={shareCopied ? "Share link copied" : "Share study pack"}
                    title="Share study pack"
                    onClick={() => void handleCreateShare()}
                    className="alnd-keycap-secondary inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold sm:h-9 sm:w-auto sm:px-3"
                  >
                    {shareCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{shareCopied ? "Copied" : "Share"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle Socratic Tutor"
                    title="Toggle Socratic Tutor"
                    onClick={() => setDrawer(drawer === "tutor" ? null : "tutor")}
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold sm:h-9 sm:w-auto sm:px-3.5 ${
                      drawer === "tutor" ? "alnd-keycap-primary" : "alnd-keycap-secondary"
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
                className={`hidden h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold sm:h-9 lg:inline-flex ${
                  drawer === "connect" ? "alnd-keycap-primary" : "alnd-keycap-secondary"
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>Connect AI</span>
              </button>
            </div>
          </header>

          {shareUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-600/25 bg-emerald-500/10 px-4 py-2 font-mono text-xs sm:px-6">
              <span className="truncate">Shareable fork link: {shareUrl}</span>
              <button
                type="button"
                onClick={() => setShareUrl(null)}
                className="font-semibold opacity-75 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Main Workspace Surface */}
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
            {initialPack ? (
              <div className="space-y-6">
                {/* Recessed Debossed Modality Track with Floating Active Pill */}
                <div className="alnd-trough flex max-w-full items-center justify-between gap-0.5 overflow-x-auto whitespace-nowrap rounded-2xl p-1 sm:justify-start sm:gap-1 sm:p-1.5">
                  {(
                    [
                      { id: "lab" as StudioTab, label: "Interactive Lab", shortLabel: "Lab", icon: FlaskConical, show: initialPack.interactiveLabs.length > 0 },
                      { id: "guide" as StudioTab, label: "Study Guide", shortLabel: "Guide", icon: BookOpen, show: Boolean(initialPack.studyGuide) },
                      { id: "problems" as StudioTab, label: "Worked Problems", shortLabel: "Problems", icon: ListChecks, show: Boolean(initialPack.problemSet) },
                      { id: "review" as StudioTab, label: `Spaced Review (${masteryStats.dueCount})`, shortLabel: "Review", icon: Brain, show: initialPack.reviewItems.length > 0 },
                      { id: "sources" as StudioTab, label: `Sources (${initialPack.sourceChunks.length})`, shortLabel: "Sources", icon: FileText, show: true },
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
                          className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition sm:gap-1.5 sm:px-3.5 ${
                            active
                              ? "alnd-pill-active font-semibold"
                              : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          <Icon className={`hidden h-3.5 w-3.5 shrink-0 min-[480px]:block ${active ? "text-[#E04F26]" : ""}`} />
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
                    <div className="alnd-plate rounded-2xl p-5 sm:p-6">
                      <MathMarkdown
                        content={initialPack.studyGuide.overview}
                        className="max-w-[68ch] text-sm leading-relaxed opacity-90"
                      />
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {initialPack.studyGuide.keyConcepts.map((kc) => (
                          <button
                            key={kc.key}
                            type="button"
                            onClick={() => {
                              setConceptFilter(kc.key);
                              setActiveTab("review");
                            }}
                            className="alnd-keycap-secondary rounded-xl p-3.5 text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-xs font-bold text-[#E04F26]">
                                {kc.label}
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5 opacity-50" />
                            </div>
                            <p className="mt-1 text-xs leading-relaxed opacity-80">
                              <MathMarkdown inline content={kc.oneLine} />
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {initialPack.figures.length > 0 && (
                      <div className="space-y-3">
                        <h2 className="font-display text-base font-bold">Extracted source figures</h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {initialPack.figures.map((fig) => (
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

                    <div className="alnd-plate space-y-8 rounded-2xl p-5 sm:p-7">
                      {initialPack.studyGuide.sections.map((sec) => (
                        <section key={sec.id} className="space-y-2.5 border-b border-current/10 pb-7 last:border-b-0 last:pb-0">
                          <h2 className="font-display text-xl font-bold">{sec.heading}</h2>
                          <MathMarkdown
                            content={sec.bodyMarkdown}
                            onCitationClick={jumpToCitation}
                            className="max-w-[68ch] text-sm leading-relaxed opacity-90"
                          />
                          <div className="mt-3 rounded-xl border-l-3 border-[#E04F26] bg-[#E04F26]/[0.06] px-4 py-2.5 text-xs font-medium leading-relaxed">
                            <span className="font-mono font-semibold text-[#E04F26]">Takeaway: </span>
                            <MathMarkdown inline content={sec.takeaway} />
                          </div>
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
                      <p className="text-xs opacity-75">
                        Every citation chip in the study guide, worked problems, and Socratic tutor links to an indexed passage below.
                      </p>
                      {highlightedChunk !== null && (
                        <button
                          type="button"
                          onClick={() => setHighlightedChunk(null)}
                          className="alnd-keycap-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-mono text-[11px] font-semibold text-[#E04F26]"
                        >
                          Showing [§{highlightedChunk + 1}] ×
                        </button>
                      )}
                    </div>
                    <div className="alnd-plate divide-y divide-current/10 overflow-hidden rounded-2xl">
                      {initialPack.sourceChunks.map((chunk) => {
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
            ) : (
              <div className="alnd-plate mx-auto max-w-lg rounded-2xl p-8 text-center">
                <h2 className="font-display text-xl font-bold">Open a course or build a new pack</h2>
                <p className="mt-2 text-sm opacity-75">
                  Paste a confusing passage, drop a textbook PDF, or choose one of the open courses from the left bench.
                </p>
                <button
                  type="button"
                  onClick={openComposer}
                  className="alnd-keycap-primary mt-5 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Study Pack</span>
                </button>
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
              className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px]"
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
              className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l shadow-2xl ${
                dark
                  ? "border-white/12 bg-[#0B0F15] text-[#F1F5F9]"
                  : "border-[#0E131B]/12 bg-[#F3F5F8] text-[#0E131B]"
              }`}
            >
              <div className="flex h-16 items-center justify-between border-b border-current/10 px-5">
                <span className="font-display text-sm font-bold">
                  {drawer === "tutor"
                    ? "Socratic Tutor"
                    : drawer === "connect"
                      ? "Connect Your AI (MCP)"
                      : "Account, Quota & API Key"}
                </span>
                <button
                  type="button"
                  aria-label="Close drawer"
                  onClick={() => setDrawer(null)}
                  className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-xl"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {drawer === "tutor" && (
                <div className="flex flex-1 flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-current/10 px-5 py-3 text-xs">
                    <span className="font-medium opacity-75">Teaching style</span>
                    <div className="alnd-trough inline-flex rounded-xl p-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setTutorMode("socratic")}
                        className={`rounded-lg px-3 py-1 font-semibold transition ${
                          tutorMode === "socratic" ? "alnd-pill-active" : "opacity-70"
                        }`}
                      >
                        Socratic hints
                      </button>
                      <button
                        type="button"
                        onClick={() => setTutorMode("direct")}
                        className={`rounded-lg px-3 py-1 font-semibold transition ${
                          tutorMode === "direct" ? "alnd-pill-active" : "opacity-70"
                        }`}
                      >
                        Direct explain
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-5">
                    {chatMessages.length === 0 && (
                      <div className="space-y-3 text-xs">
                        <p className="leading-relaxed opacity-80">
                          Ask anything about <strong>{initialPack?.title}</strong>. Answers cite exact
                          passages and inherit your folder context memory.
                        </p>
                        <div className="space-y-2">
                          {[
                            "Quiz me on the single hardest concept here without giving away the answer.",
                            "Walk me through the intuition behind the main equation step by step.",
                            "Give me a fresh real-world counterexample to test my understanding.",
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
                            ? "ml-8 bg-[#E04F26] text-white shadow-[0_6px_16px_-8px_rgba(224,79,38,0.65)]"
                            : "alnd-plate mr-4"
                        }`}
                      >
                        <MathMarkdown
                          content={m.content || "..."}
                          onCitationClick={jumpToCitation}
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
                      placeholder="Ask a question or test your intuition..."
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
                </div>
              )}

              {drawer === "connect" && (
                <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
                  <p className="leading-relaxed opacity-85">
                    Connect Claude Code, Claude Desktop, Codex, or Antigravity to your AlignEd library
                    over MCP. Your agent can ingest notes, check your weakest FSRS-5 concepts, quiz
                    you, and share study packs.
                  </p>

                  {!user ? (
                    <div className="alnd-plate rounded-2xl p-4">
                      <p className="text-xs leading-relaxed opacity-80">
                        Sign in first to generate a pairing code for your AI agent.
                      </p>
                      <button
                        type="button"
                        onClick={() => setDrawer("account")}
                        className="alnd-keycap-primary mt-3.5 h-10 rounded-xl px-4 text-xs font-semibold"
                      >
                        Sign in to pair agent
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={pairingLoading}
                        onClick={() => void handleIssuePairing()}
                        className="alnd-keycap-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                      >
                        {pairingLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Terminal className="h-4 w-4" />
                        )}
                        <span>Generate 8-character pairing code</span>
                      </button>

                      {pairing && (
                        <div className="alnd-plate space-y-3 rounded-2xl p-4">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs opacity-65">One-time code (10 min)</span>
                            <span className="font-mono text-lg font-bold tracking-widest text-[#E04F26]">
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
                            className="alnd-keycap-secondary flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                          >
                            {promptCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>
                              {promptCopied
                                ? "Copied setup prompt for Claude / Codex"
                                : "Copy 1-paste setup prompt"}
                            </span>
                          </button>
                          <pre className="alnd-well-dark max-h-40 overflow-auto p-3 font-mono text-[11px] text-slate-300">
                            {mcpSetupPrompt}
                          </pre>
                        </div>
                      )}

                      <div className="space-y-2.5 border-t border-current/10 pt-4">
                        <p className="font-display text-xs font-bold opacity-75">
                          Connected agents ({agents.length})
                        </p>
                        {agents.length === 0 ? (
                          <p className="text-xs opacity-65">No connected agents yet.</p>
                        ) : (
                          agents.map((a) => (
                            <div
                              key={a.id}
                              className="alnd-plate flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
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
                                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-rose-600 hover:bg-rose-500/10"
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
                    <div className="alnd-plate space-y-4 rounded-2xl p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-display font-bold">{user.name}</p>
                          <p className="font-mono text-xs opacity-70">{user.email}</p>
                        </div>
                        <span className="rounded-lg bg-[#E04F26]/14 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E04F26]">
                          {user.tier}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                        <div className="rounded-xl border border-current/10 bg-black/[0.025] p-3 dark:bg-black/25">
                          <div className="text-[10px] opacity-65">Free packs used</div>
                          <div className="mt-1 font-semibold tabular-nums">
                            {user.packsGenerated} / {user.tier === "vip" ? "∞" : "3"}
                          </div>
                        </div>
                        <div className="rounded-xl border border-current/10 bg-black/[0.025] p-3 dark:bg-black/25">
                          <div className="text-[10px] opacity-65">Tutor / grade turns</div>
                          <div className="mt-1 font-semibold tabular-nums">
                            {user.tutorTurnsUsed} / {user.tier === "vip" ? "∞" : "30"}
                          </div>
                        </div>
                      </div>

                      {user.tier !== "vip" && (
                        <div className="space-y-2 border-t border-current/10 pt-3">
                          <label className="block text-xs font-medium opacity-75">VIP pass code</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={vipCode}
                              onChange={(e) => setVipCode(e.target.value)}
                              placeholder="Enter VIP pass code..."
                              className="h-10 min-w-0 flex-1 rounded-xl border border-current/15 bg-transparent px-3 text-xs outline-none focus:border-[#E04F26]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleActivateVip()}
                              className="alnd-keycap-secondary h-10 rounded-xl px-3.5 text-xs font-semibold"
                            >
                              Apply
                            </button>
                          </div>
                          {vipMsg && <p className="text-xs font-medium text-[#E04F26]">{vipMsg}</p>}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/auth/session", { method: "DELETE" });
                          setUser(null);
                          router.refresh();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 text-xs font-medium text-rose-600 hover:underline"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  ) : (
                    <div className="alnd-plate space-y-4 rounded-2xl p-4">
                      <a
                        href={`/api/auth/google?returnTo=${encodeURIComponent(
                          initialPack ? `/pack/${initialPack.slug}` : "/studio",
                        )}`}
                        className="alnd-keycap-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                      >
                        Continue with Google
                      </a>

                      <div className="flex items-center gap-3 text-xs opacity-50">
                        <span className="h-px flex-1 bg-current" />
                        <span>or email</span>
                        <span className="h-px flex-1 bg-current" />
                      </div>

                      <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3">
                        <div className="alnd-trough grid grid-cols-2 gap-1 rounded-xl p-1 text-xs">
                          <button
                            type="button"
                            onClick={() => setAuthMode("signin")}
                            className={`h-8 rounded-lg font-semibold transition ${
                              authMode === "signin" ? "alnd-pill-active" : "opacity-65"
                            }`}
                          >
                            Sign in
                          </button>
                          <button
                            type="button"
                            onClick={() => setAuthMode("signup")}
                            className={`h-8 rounded-lg font-semibold transition ${
                              authMode === "signup" ? "alnd-pill-active" : "opacity-65"
                            }`}
                          >
                            Create account
                          </button>
                        </div>
                        {authMode === "signup" && (
                          <input
                            type="text"
                            required
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder="Your name"
                            className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-[#E04F26]"
                          />
                        )}
                        <input
                          type="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@university.edu or gmail.com"
                          className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-[#E04F26]"
                        />
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Password (8+ characters)"
                          className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-[#E04F26]"
                        />
                        {authError && <p className="text-xs text-rose-600">{authError}</p>}
                        <button
                          type="submit"
                          disabled={authBusy}
                          className="alnd-keycap-secondary h-10 w-full rounded-xl text-xs font-semibold"
                        >
                          {authBusy ? "Working..." : authMode === "signup" ? "Create free account" : "Sign in"}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Browser-Only BYOK Panel */}
                  <div className="alnd-plate space-y-3 rounded-2xl p-4">
                    <div className="flex items-center gap-2 font-display text-xs font-bold">
                      <KeyRound className="h-4 w-4 text-[#0D8A6A] dark:text-emerald-400" />
                      <span>Browser-only API key (BYOK)</span>
                    </div>
                    <p className="text-xs leading-relaxed opacity-75">
                      Stored strictly in your browser&apos;s localStorage and sent per request over HTTPS.
                      Never saved to AlignEd&apos;s database. Unlocks unlimited generations and tutor turns.
                    </p>
                    <select
                      value={byokProvider}
                      onChange={(e) => setByokProvider(e.target.value as ByokProvider)}
                      className="h-10 w-full rounded-xl border border-current/15 bg-white px-3 text-xs text-[#0E131B] outline-none dark:bg-[#131A26] dark:text-[#F1F5F9]"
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
                      className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3 font-mono text-xs outline-none focus:border-[#E04F26]"
                    />
                    {byokMsg && (
                      <p className="text-xs font-medium text-[#0D8A6A] dark:text-emerald-400">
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
                        className="alnd-keycap-primary h-10 flex-1 rounded-xl text-xs font-semibold"
                      >
                        Save key locally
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
                          className="alnd-keycap-secondary h-10 rounded-xl px-3.5 text-xs font-semibold"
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

      {/* One-Screen-at-a-Time Study Pack Composer Wizard */}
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
            className="alnd-chassis w-full max-w-xl"
          >
            <div className={`rounded-[13px] p-5 sm:p-6 ${dark ? "bg-[#111722] text-[#F1F5F9]" : "bg-white text-[#0E131B]"}`}>
              {/* Wizard Header */}
              <div className="flex items-center justify-between gap-3 border-b border-current/10 pb-4">
                <div className="flex items-center gap-2.5">
                  {composeStep === 2 && !generating && (
                    <button
                      type="button"
                      aria-label="Back to source options"
                      onClick={() => {
                        setComposeStep(1);
                        setGenError(null);
                      }}
                      className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-xl"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  )}
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      {composeStep === 1
                        ? "What are you studying from?"
                        : composeKind === "paste"
                          ? "Paste your notes or passage"
                          : composeKind === "pdf"
                            ? "Drop a textbook or lecture PDF"
                            : "Import a public course URL"}
                    </h2>
                    <p className="font-mono text-[11px] opacity-60">Step {composeStep} of 2</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setComposeOpen(false)}
                  className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-xl"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Step 1: Single Clean Source Choice */}
              {composeStep === 1 && (
                <div className="mt-5 space-y-3">
                  {(
                    [
                      {
                        id: "paste" as const,
                        title: "Paste notes or a confusing paragraph",
                        desc: "Fastest path (5 seconds). Paste derivations, lecture transcripts, or problem setups.",
                        icon: FileText,
                      },
                      {
                        id: "pdf" as const,
                        title: "Upload a textbook chapter or slides PDF",
                        desc: "Parsed locally in your browser so 40MB PDFs extract smoothly with diagram crops.",
                        icon: Upload,
                      },
                      {
                        id: "url" as const,
                        title: "Import a public article or course notes URL",
                        desc: "Fetch public readings directly into a cited study guide, live lab, and review deck.",
                        icon: Link2,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setComposeKind(opt.id);
                          setComposeStep(2);
                        }}
                        className="alnd-keycap-secondary flex w-full items-center gap-3.5 rounded-2xl p-4 text-left"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E04F26]/12 text-[#E04F26]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="font-display block text-sm font-bold">{opt.title}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed opacity-75">
                            {opt.desc}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Step 2: Focused Single-Source Input */}
              {composeStep === 2 && (
                <form onSubmit={(e) => void handleGeneratePack(e)} className="mt-5 space-y-4">
                  <div className={folders.length > 0 ? "grid gap-3 sm:grid-cols-2" : "block"}>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold opacity-80">Title</label>
                      <input
                        type="text"
                        required={composeKind !== "pdf"}
                        value={composeTitle}
                        onChange={(e) => setComposeTitle(e.target.value)}
                        placeholder="e.g. Week 4: Oligopoly & Cournot"
                        className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
                      />
                    </div>
                    {folders.length > 0 && (
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold opacity-80">
                          Course folder
                        </label>
                        <select
                          value={composeFolderId}
                          onChange={(e) => setComposeFolderId(e.target.value)}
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

                  {composeKind === "paste" && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold opacity-80">
                        Reading or lecture notes
                      </label>
                      <textarea
                        rows={7}
                        required
                        value={composeText}
                        onChange={(e) => setComposeText(e.target.value)}
                        placeholder="Paste paragraphs, derivations, or lecture notes here..."
                        className="w-full rounded-xl border border-current/15 bg-black/[0.02] p-3.5 text-sm shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.06)] outline-none focus:border-[#E04F26] dark:bg-black/25"
                      />
                    </div>
                  )}

                  {composeKind === "pdf" && (
                    <div className="space-y-3 rounded-2xl border-2 border-dashed border-current/20 bg-black/[0.02] p-5 dark:bg-black/25">
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => setComposePdf(e.target.files?.[0] ?? null)}
                        className="block w-full text-xs"
                      />
                      <p className="text-xs leading-relaxed opacity-70">
                        Extracted right inside your browser so large textbooks stay fast with zero upload timeouts.
                      </p>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={extractFigures}
                          onChange={(e) => setExtractFigures(e.target.checked)}
                          className="h-4 w-4 accent-[#E04F26]"
                        />
                        Auto-crop textbook diagrams and charts
                      </label>
                    </div>
                  )}

                  {composeKind === "url" && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold opacity-80">
                        Public article or course notes URL
                      </label>
                      <input
                        type="url"
                        required
                        value={composeUrl}
                        onChange={(e) => setComposeUrl(e.target.value)}
                        placeholder="https://..."
                        className="h-11 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
                      />
                    </div>
                  )}

                  {genProgress && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#E04F26]/30 bg-[#E04F26]/10 px-3.5 py-2.5 font-mono text-xs text-[#E04F26]">
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span>{genProgress}</span>
                    </div>
                  )}

                  {genError && (
                    <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
                      {genError}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 border-t border-current/10 pt-4">
                    <span className="font-mono text-[11px] opacity-65">
                      {byokActive
                        ? "Using local browser API key"
                        : user
                          ? user.tier === "vip"
                            ? "VIP unlimited active"
                            : `Free tier (${user.packsGenerated}/3 packs)`
                          : "Sign in or BYOK required"}
                    </span>
                    <button
                      type="submit"
                      disabled={generating}
                      className="alnd-keycap-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-60"
                    >
                      {generating && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{generating ? "Building pack..." : "Generate study pack"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

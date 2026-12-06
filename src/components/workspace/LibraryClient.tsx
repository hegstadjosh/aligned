"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  FolderOpen,
  FolderPlus,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { SessionUser } from "@/server/auth";
import type {
  LibraryFolderSummary,
  LibraryPackSummary,
  LibrarySourceSummary,
} from "@/server/packs";
import { extractPdfInBrowser } from "@/lib/clientPdf";
import { byokHeaders } from "@/lib/byok";

interface SearchHit {
  id: string;
  sourceId: string;
  sourceTitle: string;
  packSlug: string | null;
  pageNumber: number;
  chunkIndex: number;
  heading: string;
  snippet: string;
  score: number;
}

export function LibraryClient({
  user,
  initialFolders,
  initialSources,
  userPacks,
  guestPacks,
  flagships,
}: {
  user: SessionUser | null;
  initialFolders: LibraryFolderSummary[];
  initialSources: LibrarySourceSummary[];
  userPacks: LibraryPackSummary[];
  guestPacks: LibraryPackSummary[];
  flagships: LibraryPackSummary[];
}) {
  const router = useRouter();
  const [folders, setFolders] = useState(initialFolders);
  const [sources, setSources] = useState(initialSources);
  const [activeFolderId, setActiveFolderId] = useState<string | "all">("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNoteDraft, setFolderNoteDraft] = useState("");

  // Multi-source selection
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);

  // Global Semantic + Keyword Search
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchHit[] | null>(null);

  // Quick Save Source to Library (signed-in)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadKind, setUploadKind] = useState<"pdf" | "paste" | "url">("pdf");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadText, setUploadText] = useState("");
  const [uploadUrl, setUploadUrl] = useState("");
  const [uploadPdf, setUploadPdf] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const personalPacks = user ? userPacks : guestPacks;

  const filteredPacks =
    activeFolderId === "all"
      ? personalPacks
      : personalPacks.filter((p) => p.folderId === activeFolderId);

  const filteredSources =
    activeFolderId === "all"
      ? sources
      : sources.filter((s) => s.folderId === activeFolderId);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch("/api/library/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          query: searchQuery.trim(),
          folderId: activeFolderId !== "all" ? activeFolderId : undefined,
          includeExamples: !user && guestPacks.length === 0,
        }),
      });
      const data = (await res.json()) as { results?: SearchHit[] };
      setSearchResults(data.results ?? []);
    } finally {
      setSearching(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !user) return;
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    const data = (await res.json()) as { folder?: LibraryFolderSummary };
    if (res.ok && data.folder) {
      setFolders((prev) => [...prev, data.folder!]);
      setNewFolderName("");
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

  const handleUploadSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/signin?returnTo=/library");
      return;
    }
    setUploading(true);
    setUploadMsg(null);
    try {
      let pages: Array<{ pageNumber: number; text: string }> = [];
      let figures: Array<{
        pageNumber: number;
        label: string;
        caption: string;
        bboxJson: unknown;
        dataUrl: string;
      }> = [];
      if (uploadKind === "pdf") {
        if (!uploadPdf) throw new Error("Choose a PDF file first.");
        const extracted = await extractPdfInBrowser(uploadPdf, {
          extractFigures: true,
          onProgress: (m) => setUploadMsg(m),
        });
        pages = extracted.pages;
        figures = extracted.figures;
      } else if (uploadKind === "paste") {
        pages = [{ pageNumber: 1, text: uploadText.trim() }];
      }

      const finalTitle =
        uploadTitle.trim() ||
        (uploadKind === "pdf" && uploadPdf ? uploadPdf.name.replace(/\.pdf$/i, "") : "Saved Reading");

      const res = await fetch("/api/sources/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({
          title: finalTitle,
          folderId: activeFolderId !== "all" ? activeFolderId : null,
          kind: uploadKind,
          pages: uploadKind === "url" ? undefined : pages,
          url: uploadKind === "url" ? uploadUrl.trim() : undefined,
          figures: figures.length > 0 ? figures : undefined,
        }),
      });
      const data = (await res.json()) as { source?: LibrarySourceSummary; error?: string };
      if (!res.ok || !data.source) throw new Error(data.error || "Could not upload document.");

      setSources((prev) => [data.source!, ...prev]);
      setUploadTitle("");
      setUploadText("");
      setUploadUrl("");
      setUploadPdf(null);
      setUploadOpen(false);
      setUploadMsg(null);
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const toggleSelectSource = (id: string) => {
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleDeleteSource = async (id: string) => {
    await fetch(`/api/sources/upload?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setSources((prev) => prev.filter((s) => s.id !== id));
    setSelectedSourceIds((prev) => prev.filter((x) => x !== id));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header + Primary Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Study Library</h1>
          <p className="mt-1 text-sm opacity-75">
            {user
              ? "Organize readings into course folders, search every passage, and generate study kits from one or multiple documents."
              : "Drop your own PDF, notes, or article to build a study kit immediately, or sign in to organize folders across classes."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => setUploadOpen((v) => !v)}
              className="alnd-keycap-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Save Source Only</span>
            </button>
          )}
          {filteredPacks.length > 0 && (
            <Link
              href="/create"
              className="alnd-keycap-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>New Study Kit</span>
            </Link>
          )}
        </div>
      </div>

      {/* Global Hybrid Semantic + Keyword Search */}
      <form onSubmit={(e) => void handleSearch(e)} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!e.target.value.trim()) setSearchResults(null);
            }}
            placeholder={
              user
                ? "Search across all your readings, PDFs, and notes..."
                : "Search passages across your session kits or example readings..."
            }
            className="h-11 w-full rounded-xl border border-current/15 bg-white/80 pl-10 pr-4 text-sm outline-none focus:border-[#E04F26] dark:bg-white/[0.04]"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="alnd-keycap-secondary inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
        >
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Search</span>}
        </button>
      </form>

      {/* Search Results Panel */}
      {searchResults !== null && (
        <div className="alnd-plate space-y-3 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Search results ({searchResults.length})
            </h2>
            <button
              type="button"
              onClick={() => setSearchResults(null)}
              className="font-mono text-xs text-[#E04F26] hover:underline"
            >
              Clear
            </button>
          </div>
          {searchResults.length === 0 ? (
            <p className="text-xs opacity-75">No matching passages found. Try a broader term.</p>
          ) : (
            <div className="divide-y divide-current/10">
              {searchResults.map((hit) => (
                <div key={hit.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">
                      {hit.sourceTitle}{" "}
                      <span className="font-mono text-[11px] text-[#E04F26]">
                        / {hit.heading} (p. {hit.pageNumber})
                      </span>
                    </span>
                    {hit.packSlug && (
                      <Link
                        href={`/pack/${hit.packSlug}`}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#E04F26] hover:underline"
                      >
                        Open kit <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed opacity-80">{hit.snippet}...</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Save Source Drawer/Card (Signed-in Users) */}
      {uploadOpen && user && (
        <form onSubmit={(e) => void handleUploadSource(e)} className="alnd-plate space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Save a document to your library</h2>
            <div className="alnd-trough inline-flex rounded-xl p-1 text-xs">
              {(["pdf", "paste", "url"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setUploadKind(k)}
                  className={`rounded-lg px-3 py-1 font-semibold ${
                    uploadKind === k ? "alnd-pill-active" : "opacity-70"
                  }`}
                >
                  {k === "pdf" ? "PDF" : k === "paste" ? "Paste Notes" : "Web URL"}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            placeholder="Document title (e.g. Week 5 Reading, Lecture 8 Notes)"
            className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
          />

          {uploadKind === "pdf" && (
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setUploadPdf(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border-2 border-dashed border-current/20 p-4 text-xs"
            />
          )}
          {uploadKind === "paste" && (
            <textarea
              rows={5}
              value={uploadText}
              onChange={(e) => setUploadText(e.target.value)}
              placeholder="Paste reading text, lecture notes, or excerpts..."
              className="w-full rounded-xl border border-current/15 bg-transparent p-3.5 text-sm outline-none focus:border-[#E04F26]"
            />
          )}
          {uploadKind === "url" && (
            <input
              type="url"
              value={uploadUrl}
              onChange={(e) => setUploadUrl(e.target.value)}
              placeholder="https://..."
              className="h-10 w-full rounded-xl border border-current/15 bg-transparent px-3.5 text-sm outline-none focus:border-[#E04F26]"
            />
          )}

          {uploadMsg && <p className="font-mono text-xs text-[#E04F26]">{uploadMsg}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="alnd-keycap-secondary h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="alnd-keycap-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
            >
              {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Index &amp; Save</span>
            </button>
          </div>
        </form>
      )}

      {/* Course Folders + Inherited Memory (Signed-in Users) */}
      {user && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold opacity-80">Course &amp; topic folders</h2>
            <form onSubmit={(e) => void handleCreateFolder(e)} className="flex gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New folder (e.g. Bio 201)..."
                className="h-8 w-44 rounded-lg border border-current/15 bg-white/70 px-2.5 text-xs outline-none focus:border-[#E04F26] dark:bg-white/[0.04]"
              />
              <button
                type="submit"
                className="alnd-keycap-secondary inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveFolderId("all")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeFolderId === "all"
                  ? "border-[#E04F26] bg-[#E04F26]/12 text-[#E04F26]"
                  : "border-current/12 opacity-80 hover:opacity-100"
              }`}
            >
              All ({personalPacks.length})
            </button>
            {folders.map((f) => {
              const active = activeFolderId === f.id;
              return (
                <div key={f.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveFolderId(f.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-[#E04F26] bg-[#E04F26]/12 text-[#E04F26]"
                        : "border-current/12 opacity-80 hover:opacity-100"
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{f.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFolderId(editingFolderId === f.id ? null : f.id);
                      setFolderNoteDraft(f.contextNote);
                    }}
                    className="rounded-lg px-1.5 py-1 font-mono text-[10px] opacity-65 hover:text-[#E04F26] hover:opacity-100"
                  >
                    Memory
                  </button>
                </div>
              );
            })}
          </div>

          {editingFolderId && (
            <div className="alnd-plate space-y-2.5 rounded-2xl p-4">
              <p className="text-xs font-semibold">
                Folder memory (automatically shapes guides, quizzes, and chat in this folder)
              </p>
              <textarea
                rows={3}
                value={folderNoteDraft}
                onChange={(e) => setFolderNoteDraft(e.target.value)}
                placeholder="Paste your syllabus goals, professor emphasis, or exam format..."
                className="w-full rounded-xl border border-current/15 bg-transparent p-3 text-xs outline-none focus:border-[#E04F26]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFolderId(null)}
                  className="alnd-keycap-secondary h-8 rounded-lg px-3 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveFolderNote(editingFolderId)}
                  className="alnd-keycap-primary h-8 rounded-lg px-3.5 text-xs font-semibold"
                >
                  Save folder memory
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Multi-Source Action Bar when sources selected */}
      {selectedSourceIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E04F26]/35 bg-[#E04F26]/10 px-4 py-3 text-xs">
          <span className="font-semibold">
            {selectedSourceIds.length} document{selectedSourceIds.length > 1 ? "s" : ""} selected
          </span>
          <div className="flex items-center gap-2">
            <Link
              href={`/chat?sources=${encodeURIComponent(selectedSourceIds.join(","))}`}
              className="alnd-keycap-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Chat with Selected</span>
            </Link>
            <Link
              href={`/create?sources=${encodeURIComponent(selectedSourceIds.join(","))}`}
              className="alnd-keycap-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Build Study Kit</span>
            </Link>
          </div>
        </div>
      )}

      {/* Personal / Guest Study Kits Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">
            {user ? "Your Study Kits" : "Your Workspace"}
          </h2>
          {!user && (
            <Link href="/signin" className="text-xs font-semibold text-[#E04F26] hover:underline">
              Sign in to sync across devices
            </Link>
          )}
        </div>

        {filteredPacks.length === 0 ? (
          <div className="alnd-plate rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {user ? "No study kits in this folder yet" : "Start with your own material"}
                </h3>
                <p className="mt-1 max-w-xl text-sm opacity-75">
                  Upload any textbook PDF, lecture slides, research paper, or pasted notes. Your
                  first 2 study kits build immediately with no account required.
                </p>
              </div>
              <Link
                href="/create"
                className="alnd-keycap-primary inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                <span>Create Study Kit</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPacks.map((pack) => (
              <Link
                key={pack.id}
                href={`/pack/${pack.slug}`}
                className="alnd-plate group flex flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-[#E04F26]/40"
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-[#E04F26]">{pack.subject}</span>
                    <span className="opacity-65">{pack.difficulty}</span>
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold leading-snug group-hover:text-[#E04F26]">
                    {pack.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed opacity-75">
                    {pack.subtitle}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3 font-mono text-[11px]">
                  <span className="opacity-65">{user ? "Saved in library" : "Guest session"}</span>
                  <span className="inline-flex items-center gap-1 font-semibold group-hover:text-[#E04F26]">
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Uploaded Source Documents (Signed-in Users) */}
      {user && filteredSources.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">
              Indexed Source Documents ({filteredSources.length})
            </h2>
            <span className="text-xs opacity-65">Select multiple to synthesize or chat together</span>
          </div>
          <div className="alnd-plate divide-y divide-current/10 overflow-hidden rounded-2xl">
            {filteredSources.map((src) => {
              const checked = selectedSourceIds.includes(src.id);
              return (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs sm:px-5"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectSource(src.id)}
                      className="h-4 w-4 accent-[#E04F26]"
                    />
                    <FileText className="h-4 w-4 shrink-0 text-[#E04F26]" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{src.title}</div>
                      <div className="font-mono text-[10px] opacity-65">
                        {src.kind.toUpperCase()} / {src.pageCount} page{src.pageCount === 1 ? "" : "s"}
                      </div>
                    </div>
                  </label>
                  <button
                    type="button"
                    aria-label="Delete document"
                    onClick={() => void handleDeleteSource(src.id)}
                    className="rounded-lg p-1.5 opacity-60 hover:bg-rose-500/10 hover:text-rose-600 hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Clearly Separated Optional Public Examples */}
      <section className="space-y-3 border-t border-current/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-4 w-4 text-[#E04F26]" />
              <span>Public Example Study Kits</span>
            </h2>
            <p className="mt-0.5 text-xs opacity-70">
              Optional examples across 4 completely different subjects so you can inspect every study tool.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {flagships.map((pack) => (
            <Link
              key={pack.id}
              href={`/pack/${pack.slug}`}
              className="alnd-plate group flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-[#E04F26]/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="font-semibold text-[#E04F26]">{pack.subject}</span>
                  <span className="rounded bg-current/8 px-1.5 py-0.5 opacity-75">Example</span>
                </div>
                <h3 className="font-display mt-1.5 text-sm font-bold leading-snug group-hover:text-[#E04F26]">
                  {pack.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed opacity-75">
                  {pack.subtitle}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-end font-mono text-[11px] font-semibold group-hover:text-[#E04F26]">
                Inspect example <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

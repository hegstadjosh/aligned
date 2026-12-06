"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Brain,
  FolderOpen,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Terminal,
  User,
} from "lucide-react";
import type { SessionUser } from "@/server/auth";
import type { WorkspaceNavData } from "@/server/packs";
import { BrandMark } from "@/components/BrandMark";

const PRIMARY_NAV = [
  { href: "/library", label: "Library", icon: FolderOpen },
  { href: "/create", label: "Create", icon: Sparkles },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/study", label: "Study", icon: Brain },
] as const;

export function AppWorkspaceShell({
  user,
  nav,
  activePackSlug,
  children,
}: {
  user: SessionUser | null;
  nav: WorkspaceNavData;
  activePackSlug?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("aligned_theme");
    if (saved === "dark") setDark(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      window.localStorage.setItem("aligned_theme", next ? "dark" : "light");
      return next;
    });
  };

  const personalPacks = user ? nav.userPacks : nav.guestPacks;
  const surfaceCls = dark
    ? "dark bg-[#0B0F15] text-[#F1F5F9]"
    : "bg-[#F3F5F8] text-[#0E131B]";
  const railBg = dark
    ? "bg-[#080B10] border-white/10"
    : "bg-[#EAEFF5] border-[#0E131B]/10";

  return (
    <div className={`min-h-screen transition-colors ${surfaceCls}`}>
      <div className="flex min-h-screen">
        {/* Desktop Left Navigation Rail */}
        <aside className={`hidden w-[256px] shrink-0 border-r lg:block ${railBg}`}>
          <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto p-4">
            <div className="space-y-5">
              {/* Brand + Theme */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <Link href="/" className="flex items-center">
                    <BrandMark size="sm" inverted={dark} />
                  </Link>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                    className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-lg"
                  >
                    {dark ? (
                      <Sun className="h-4 w-4 text-amber-300" />
                    ) : (
                      <Moon className="h-4 w-4 text-[#4A5565]" />
                    )}
                  </button>
                </div>

                <Link
                  href="/create"
                  className="alnd-keycap-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Study Kit</span>
                </Link>
              </div>

              {/* 4 Primary Surfaces */}
              <nav className="space-y-1" aria-label="Workspace navigation">
                {PRIMARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition ${
                        active
                          ? "alnd-pill-active"
                          : "text-[#4A5565] hover:bg-black/[0.04] hover:text-[#0E131B] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? "text-[#E04F26]" : "opacity-75"}`} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <Link
                  href="/mcp"
                  className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition ${
                    pathname === "/mcp"
                      ? "alnd-pill-active"
                      : "text-[#4A5565] hover:bg-black/[0.04] hover:text-[#0E131B] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  <Terminal className={`h-4 w-4 ${pathname === "/mcp" ? "text-[#E04F26]" : "opacity-75"}`} />
                  <span>Connect AI (MCP)</span>
                </Link>
              </nav>

              {/* Personal or Guest Session Kits (strictly YOUR material, never fake sample data) */}
              {personalPacks.length > 0 && (
                <div className="space-y-1.5 border-t border-current/10 pt-4">
                  <div className="flex items-center justify-between px-1">
                    <p className="font-display text-xs font-semibold opacity-70">
                      {user ? "Your study kits" : "Your session kits"}
                    </p>
                    {!user && (
                      <Link
                        href="/signin"
                        className="font-mono text-[10px] font-semibold text-[#E04F26] hover:underline"
                      >
                        Save
                      </Link>
                    )}
                  </div>
                  {personalPacks.slice(0, 6).map((p) => {
                    const active = activePackSlug === p.slug;
                    return (
                      <Link
                        key={p.id}
                        href={`/pack/${p.slug}`}
                        className={`relative block rounded-xl px-3 py-2 text-xs transition ${
                          active
                            ? "alnd-pill-active font-semibold"
                            : "opacity-85 hover:bg-black/[0.04] hover:opacity-100 dark:hover:bg-white/[0.05]"
                        }`}
                      >
                        {active && (
                          <span className="absolute inset-y-2 left-1 w-1 rounded-full bg-[#E04F26]" />
                        )}
                        <div className="truncate pl-1.5">{p.title}</div>
                        <div className="mt-0.5 pl-1.5 font-mono text-[10px] opacity-60">
                          {p.subject}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Clearly Labeled Optional Examples */}
              <div className="space-y-1.5 border-t border-current/10 pt-4">
                <p className="px-1 font-display text-xs font-semibold text-[#4A5565] dark:text-slate-400">
                  Example kits
                </p>
                {nav.flagships.map((p) => {
                  const active = activePackSlug === p.slug;
                  return (
                    <Link
                      key={p.id}
                      href={`/pack/${p.slug}`}
                      className={`relative block rounded-xl px-3 py-2 text-xs transition ${
                        active
                          ? "alnd-pill-active font-semibold"
                          : "text-[#0E131B]/80 hover:bg-black/[0.04] hover:text-[#0E131B] dark:text-slate-300/80 dark:hover:bg-white/[0.05] dark:hover:text-white"
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-y-2 left-1 w-1 rounded-full bg-[#E04F26]" />
                      )}
                      <div className="truncate pl-1.5 font-medium">{p.title}</div>
                      <div className="mt-0.5 pl-1.5 font-mono text-[10px] text-[#4A5565] dark:text-slate-400">
                        {p.subject}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Bottom Account & Settings */}
            <div className="mt-6 space-y-1.5 border-t border-current/10 pt-3.5">
              <Link
                href="/settings"
                className={`flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${
                  pathname === "/settings"
                    ? "alnd-pill-active"
                    : "opacity-80 hover:bg-black/[0.04] hover:opacity-100 dark:hover:bg-white/[0.05]"
                }`}
              >
                <Settings className="h-3.5 w-3.5 opacity-75" />
                <span>Settings &amp; API Key</span>
              </Link>
              <Link
                href={user ? "/settings" : "/signin"}
                className="alnd-keycap-secondary flex h-10 w-full items-center justify-between rounded-xl px-3 text-xs font-semibold"
              >
                <span className="flex items-center gap-2 truncate">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#E04F26]" />
                  <span className="truncate">{user ? user.name : "Sign in / Free account"}</span>
                </span>
                {user && (
                  <span className="font-mono text-[10px] uppercase text-[#E04F26]">{user.tier}</span>
                )}
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="alnd-grid-canvas flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {/* Mobile Top Header (always visible, + New Kit front and center!) */}
          <header
            className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b px-3.5 backdrop-blur-xl lg:hidden ${
              dark
                ? "border-white/10 bg-[#0B0F15]/90"
                : "border-[#0E131B]/10 bg-[#F3F5F8]/90"
            }`}
          >
            <Link href="/" className="flex shrink-0 items-center">
              <BrandMark size="sm" inverted={dark} />
            </Link>

            <div className="flex items-center gap-1.5">
              {pathname !== "/create" && (
                <Link
                  href="/create"
                  className="alnd-keycap-primary inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Kit</span>
                </Link>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="alnd-keycap-secondary flex h-9 w-9 items-center justify-center rounded-xl"
              >
                {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                href={user ? "/settings" : "/signin"}
                aria-label={user ? "Account settings" : "Sign in"}
                className="alnd-keycap-secondary flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden min-[400px]:inline">{user ? "Account" : "Sign in"}</span>
              </Link>
            </div>
          </header>

          <div className="flex-1">{children}</div>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile workspace navigation"
        className={`fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t backdrop-blur-xl lg:hidden ${
          dark
            ? "border-white/10 bg-[#080B10]/95 text-slate-300"
            : "border-[#0E131B]/12 bg-[#EAEFF5]/95 text-[#4A5565]"
        }`}
      >
        {[
          { href: "/library", label: "Library", icon: BookOpen },
          { href: "/create", label: "Create", icon: Plus },
          { href: "/chat", label: "Chat", icon: MessageSquare },
          { href: "/study", label: "Study", icon: Brain },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                active ? "text-[#E04F26]" : "opacity-80 hover:opacity-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

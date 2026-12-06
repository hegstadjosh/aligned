"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import type { SessionUser } from "@/server/auth";
import { loadByok, saveByok, type ByokProvider } from "@/lib/byok";

export function SettingsClient({ initialUser }: { initialUser: SessionUser | null }) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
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
  }, []);

  const handleVip = async () => {
    setVipMsg(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pass: vipCode }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      setVipMsg("VIP pass active: unlimited server-paid kits and AI turns unlocked.");
      setUser((u) => (u ? { ...u, tier: "vip" } : u));
    } else {
      setVipMsg(data.error || "Invalid VIP code.");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Settings &amp; API Key</h1>
        <p className="mt-1 text-sm opacity-75">
          Manage your free usage quota, optional VIP pass, or bring your own API key directly in your browser.
        </p>
      </div>

      {user ? (
        <div className="alnd-plate space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">{user.name}</h2>
              <p className="font-mono text-xs opacity-70">{user.email}</p>
            </div>
            <span className="rounded-lg bg-[#E04F26]/14 px-3 py-1 font-mono text-xs font-semibold uppercase text-[#E04F26]">
              {user.tier} tier
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-current/10 bg-black/[0.025] p-3.5 font-mono text-xs dark:bg-white/[0.03]">
              <div className="text-[11px] opacity-65">Free Study Kits used</div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {user.packsGenerated} / {user.tier === "vip" ? "Unlimited" : "3"}
              </div>
            </div>
            <div className="rounded-xl border border-current/10 bg-black/[0.025] p-3.5 font-mono text-xs dark:bg-white/[0.03]">
              <div className="text-[11px] opacity-65">Tutor, grading &amp; Teach-It-Back turns</div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {user.tutorTurnsUsed} / {user.tier === "vip" ? "Unlimited" : "30"}
              </div>
            </div>
          </div>

          {user.tier !== "vip" && (
            <div className="space-y-2 border-t border-current/10 pt-4">
              <label className="block text-xs font-semibold opacity-75">Have a VIP pass code?</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={vipCode}
                  onChange={(e) => setVipCode(e.target.value)}
                  placeholder="Enter VIP code..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-current/15 bg-transparent px-3 text-sm outline-none focus:border-[#E04F26]"
                />
                <button
                  type="button"
                  onClick={() => void handleVip()}
                  className="alnd-keycap-secondary h-10 rounded-xl px-4 text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
              {vipMsg && <p className="text-xs font-medium text-[#E04F26]">{vipMsg}</p>}
            </div>
          )}

          <div className="border-t border-current/10 pt-4">
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/session", { method: "DELETE" });
                setUser(null);
                router.refresh();
              }}
              className="inline-flex h-9 items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="alnd-plate flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 sm:p-6">
          <div>
            <h2 className="font-display text-base font-bold">You are browsing as a guest</h2>
            <p className="mt-1 text-xs opacity-75">
              Sign in free to organize course folders, sync flashcards across devices, and connect AI agents via MCP.
            </p>
          </div>
          <Link
            href="/signin?returnTo=/settings"
            className="alnd-keycap-primary inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold"
          >
            Sign in / Create account
          </Link>
        </div>
      )}

      {/* Browser-Only BYOK */}
      <div className="alnd-plate space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <KeyRound className="h-4 w-4 text-[#0D8A6A] dark:text-emerald-400" />
            <span>Bring Your Own API Key (Browser-Only)</span>
          </div>
          {byokActive && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" /> Active locally
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed opacity-75">
          Stored strictly in your browser&apos;s localStorage and sent per request over HTTPS. Never
          saved to AlignEd&apos;s database. Unlocks unlimited study kits, chats, and Teach-It-Back checks.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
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
        </div>

        {byokMsg && (
          <p className="text-xs font-medium text-[#0D8A6A] dark:text-emerald-400">{byokMsg}</p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (byokKey.trim().length >= 16) {
                saveByok({ provider: byokProvider, apiKey: byokKey.trim() });
                setByokActive(true);
                setByokMsg("API key saved in this browser only.");
              } else {
                setByokMsg("Enter a valid API key (16+ characters).");
              }
            }}
            className="alnd-keycap-primary h-10 rounded-xl px-5 text-xs font-semibold"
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
              className="alnd-keycap-secondary h-10 rounded-xl px-4 text-xs font-semibold"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

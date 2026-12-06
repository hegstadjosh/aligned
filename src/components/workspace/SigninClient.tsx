"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { InAppBrowserShield } from "@/components/InAppBrowserShield";

export function SigninClient({ returnTo = "/library" }: { returnTo?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email,
          password,
          name: mode === "signup" ? name : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        router.push(returnTo);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="alnd-grid-canvas alnd-grain flex min-h-screen flex-col items-center justify-center px-4 py-10 text-[#0E131B]">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <BrandMark size="md" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A5565] hover:text-[#0E131B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back home</span>
          </Link>
        </div>

        <div className="alnd-chassis">
          <div className="space-y-5 rounded-[13px] bg-white p-6">
            <div>
              <h1 className="font-display text-xl font-bold text-[#0E131B]">
                {mode === "signup" ? "Create your free AlignEd account" : "Sign in to AlignEd"}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#4A5565]">
                Save study kits into course folders, chat across multiple PDFs, and sync your daily flashcards across phone and laptop.
              </p>
            </div>

            <InAppBrowserShield />

            <a
              href={`/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`}
              className="alnd-keycap-primary flex h-11 w-full items-center justify-center rounded-xl text-xs font-semibold"
            >
              Continue with Google
            </a>

            <div className="flex items-center gap-3 text-xs text-[#667385]">
              <span className="h-px flex-1 bg-[#0E131B]/12" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-[#0E131B]/12" />
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <div className="alnd-trough grid grid-cols-2 gap-1 rounded-xl p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className={`h-8 rounded-lg font-semibold ${
                    mode === "signin" ? "alnd-pill-active" : "text-[#4A5565]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className={`h-8 rounded-lg font-semibold ${
                    mode === "signup" ? "alnd-pill-active" : "text-[#4A5565]"
                  }`}
                >
                  Create account
                </button>
              </div>

              {mode === "signup" && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="h-10 w-full rounded-xl border border-[#0E131B]/15 px-3.5 text-sm outline-none focus:border-[#E04F26]"
                />
              )}

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu or email"
                className="h-10 w-full rounded-xl border border-[#0E131B]/15 px-3.5 text-sm outline-none focus:border-[#E04F26]"
              />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (8+ characters)"
                className="h-10 w-full rounded-xl border border-[#0E131B]/15 px-3.5 text-sm outline-none focus:border-[#E04F26]"
              />

              {error && <p className="text-xs text-rose-600">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="alnd-keycap-secondary flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{mode === "signup" ? "Create free account" : "Sign in"}</span>
              </button>
            </form>

            <div className="border-t border-[#0E131B]/10 pt-3 text-center text-xs text-[#4A5565]">
              Just want to try it first?{" "}
              <Link href="/create" className="font-semibold text-[#E04F26] hover:underline">
                Build a Study Kit without signing in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

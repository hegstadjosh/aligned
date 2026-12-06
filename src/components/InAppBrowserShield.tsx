"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, ShieldAlert } from "lucide-react";

const IN_APP_UA = /Instagram|FBAN|FBAV|LinkedInApp|BytedanceWebview|TikTok|Snapchat|Line\//i;

export function useIsInAppBrowser(): boolean {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    if (typeof navigator !== "undefined" && IN_APP_UA.test(navigator.userAgent)) {
      setInApp(true);
    }
  }, []);
  return inApp;
}

export function InAppBrowserShield({ onContinueEmail }: { onContinueEmail?: () => void }) {
  const inApp = useIsInAppBrowser();
  const [copied, setCopied] = useState(false);

  if (!inApp) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="space-y-2">
          <p className="font-semibold">Open in Safari or Chrome for Google Sign-In</p>
          <p className="text-xs leading-relaxed opacity-85">
            In-app browsers (Instagram, LinkedIn, TikTok) block Google sign-in. Open this page in
            your regular browser, or sign in with email right here.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-current/20 bg-white/80 px-3 text-xs font-medium text-neutral-900"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Link copied" : "Copy link"}
            </button>
            {onContinueEmail && (
              <button
                type="button"
                onClick={onContinueEmail}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 text-xs font-medium text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Use Email Sign-In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

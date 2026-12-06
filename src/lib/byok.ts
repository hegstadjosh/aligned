export type ByokProvider = "google" | "openai" | "anthropic";

export interface StoredByok {
  provider: ByokProvider;
  apiKey: string;
}

const STORAGE_KEY = "aligned_byok_v1";

export function loadByok(): StoredByok | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredByok>;
    if (
      (parsed.provider === "google" ||
        parsed.provider === "openai" ||
        parsed.provider === "anthropic") &&
      typeof parsed.apiKey === "string" &&
      parsed.apiKey.trim().length >= 16
    ) {
      return { provider: parsed.provider, apiKey: parsed.apiKey.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveByok(creds: StoredByok | null) {
  if (typeof window === "undefined") return;
  if (!creds) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(creds));
}

export function byokHeaders(): Record<string, string> {
  const creds = loadByok();
  if (!creds) return {};
  return {
    "x-aligned-byok-provider": creds.provider,
    "x-aligned-byok-key": creds.apiKey,
  };
}

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPublicIpAddress(addr: string): boolean {
  const clean = addr.replace(/^\[|\]$/g, "").toLowerCase();
  const ver = isIP(clean);
  if (ver === 4) {
    const parts = clean.split(".").map(Number);
    const [a, b] = parts;
    if (a === undefined || b === undefined) return false;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a >= 224) return false;
    return true;
  }
  if (ver === 6) {
    if (
      clean === "::1" ||
      clean === "::" ||
      clean.startsWith("fe80:") ||
      clean.startsWith("fc") ||
      clean.startsWith("fd")
    ) {
      return false;
    }
    if (clean.startsWith("::ffff:")) {
      return isPublicIpAddress(clean.slice(7));
    }
    return true;
  }
  return false;
}

export async function validatePublicUrl(raw: string): Promise<URL | null> {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    const h = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (
      !h ||
      h === "localhost" ||
      h.endsWith(".localhost") ||
      h.endsWith(".local") ||
      h.endsWith(".internal")
    ) {
      return null;
    }
    if (isIP(h)) {
      return isPublicIpAddress(h) ? u : null;
    }
    const records = await lookup(h, { all: true });
    if (records.length === 0) return null;
    for (const rec of records) {
      if (!isPublicIpAddress(rec.address)) return null;
    }
    return u;
  } catch {
    return null;
  }
}

export async function fetchSafePublicText(
  rawUrl: string,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  let current = rawUrl;
  for (let hop = 0; hop < 4; hop++) {
    const valid = await validatePublicUrl(current);
    if (!valid) return { ok: false, error: "Enter a valid public https:// URL." };

    const resp = await fetch(valid.toString(), {
      headers: { "User-Agent": "AlignEdStudyBot/1.0" },
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get("location");
      if (!loc) return { ok: false, error: "Invalid redirect from URL." };
      current = new URL(loc, valid).toString();
      continue;
    }

    if (!resp.ok) {
      return { ok: false, error: `Could not fetch URL (HTTP ${resp.status}).` };
    }

    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("text/html") && !ct.includes("text/plain") && !ct.includes("application/xhtml")) {
      return { ok: false, error: "URL must point to an HTML or plain-text reading." };
    }

    const maxBytes = 512 * 1024;
    const reader = resp.body?.getReader();
    if (!reader) return { ok: false, error: "Empty response from URL." };
    const decoder = new TextDecoder();
    let total = 0;
    let body = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        body += decoder.decode(
          value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))),
        );
        await reader.cancel().catch(() => {});
        break;
      }
      body += decoder.decode(value, { stream: true });
    }

    const stripped = body
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 40_000);

    if (stripped.length < 80) {
      return {
        ok: false,
        error: "Not enough readable text found at that URL. Try pasting the passage directly.",
      };
    }
    return { ok: true, text: stripped };
  }
  return { ok: false, error: "Too many redirects while fetching URL." };
}

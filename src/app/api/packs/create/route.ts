import { randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import {
  enforceAndReserveSpend,
  extractByokFromRequest,
  hashClientIp,
  settleSpend,
  SpendGuardError,
} from "@/server/ai/gateway";
import {
  chunkPages,
  embedChunksBatch,
  hashSourceText,
  resolveFolderContextChain,
} from "@/server/ai/ingest";
import { generateStudyPackFromChunks } from "@/server/ai/generator";

export const maxDuration = 120;

const DATA_IMAGE_RE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/;

const createPackSchema = z.object({
  title: z.string().min(1).max(160),
  folderId: z.string().uuid().nullable().optional(),
  kind: z.enum(["paste", "pdf", "url"]),
  pages: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1),
        text: z.string().min(1).max(60_000),
      }),
    )
    .max(60)
    .optional(),
  url: z.string().url().max(600).optional(),
  figures: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1),
        label: z.string().min(1).max(120),
        caption: z.string().max(400).optional(),
        bboxJson: z.unknown().optional(),
        dataUrl: z.string().max(600_000).regex(DATA_IMAGE_RE, "Only base64 PNG, JPEG, or WebP images are allowed."),
      }),
    )
    .max(8)
    .optional(),
});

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
    if (clean === "::1" || clean === "::" || clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd")) {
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

async function fetchSafePublicText(rawUrl: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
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

    // Stream with hard 512 KB byte cap to prevent memory exhaustion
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
        body += decoder.decode(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))));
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
      return { ok: false, error: "Not enough readable text found at that URL. Try pasting the passage directly." };
    }
    return { ok: true, text: stripped };
  }
  return { ok: false, error: "Too many redirects while fetching URL." };
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  if (!user && !byok) {
    return NextResponse.json(
      { error: "Sign in with Google or email to generate Study Packs, or add your own browser API key in Settings." },
      { status: 401 },
    );
  }

  const parsed = createPackSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a title and valid pasted text, PDF pages, or a public URL." },
      { status: 400 },
    );
  }

  // Require signed-in account for server-side URL fetching
  if (parsed.data.kind === "url" && !user) {
    return NextResponse.json(
      { error: "Sign in to import readings from a public URL, or paste the passage directly." },
      { status: 401 },
    );
  }

  // Reserve quota + rate-limit + spend guard BEFORE fetching URLs, embedding, or inserting DB rows
  let reservation;
  try {
    reservation = await enforceAndReserveSpend({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      kind: "pack",
      operation: "generate_pack",
      estimatedMicrodollars: 35_000,
      byok,
    });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    throw err;
  }

  try {
    let pages = parsed.data.pages ?? [];

    if (parsed.data.kind === "url") {
      if (!parsed.data.url) {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
        return NextResponse.json({ error: "Enter a valid public https:// URL." }, { status: 400 });
      }
      const fetched = await fetchSafePublicText(parsed.data.url);
      if (!fetched.ok) {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
        return NextResponse.json({ error: fetched.error }, { status: 400 });
      }
      pages = [{ pageNumber: 1, text: fetched.text }];
    }

    const combinedText = pages.map((p) => p.text).join("\n\n").trim();
    if (combinedText.length < 60) {
      await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
      return NextResponse.json(
        { error: "Add at least a short paragraph (60+ characters) so AlignEd has material to work with." },
        { status: 400 },
      );
    }

    const chunks = chunkPages(pages);
    if (chunks.length === 0) {
      await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
      return NextResponse.json({ error: "No text chunks could be extracted." }, { status: 400 });
    }

    const db = getDb();
    let folderId: string | null = null;
    let folderContextText = "";
    if (user && parsed.data.folderId) {
      const [folder] = await db
        .select({ id: schema.folders.id })
        .from(schema.folders)
        .where(and(eq(schema.folders.id, parsed.data.folderId), eq(schema.folders.userId, user.id)))
        .limit(1);
      if (folder) {
        folderId = folder.id;
        const chain = await resolveFolderContextChain(user.id, folder.id);
        folderContextText = chain
          .filter((f) => f.contextNote.trim())
          .map((f) => `[${f.name}] ${f.contextNote}`)
          .join("\n");
      }
    }

    const [source] = await db
      .insert(schema.sources)
      .values({
        userId: user?.id ?? null,
        folderId,
        title: parsed.data.title.trim(),
        kind: parsed.data.kind,
        rawText: combinedText.slice(0, 200_000),
        pageCount: pages.length,
        fileHash: hashSourceText(combinedText),
      })
      .returning();

    if (!source) {
      await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
      return NextResponse.json({ error: "Could not store source material." }, { status: 500 });
    }

    const slugBase =
      parsed.data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "study-pack";
    // 96 bits of entropy for guest BYOK packs so unlisted slugs are unguessable
    const suffix = user ? randomBytes(3).toString("hex") : randomBytes(12).toString("base64url");
    const slug = `${slugBase}-${suffix}`;

    const [pack] = await db
      .insert(schema.packs)
      .values({
        userId: user?.id ?? null,
        folderId,
        sourceId: source.id,
        slug,
        title: parsed.data.title.trim(),
        subtitle: "Generating study guide, interactive lab, worked problems, and FSRS-5 deck...",
        subject: "Study Pack",
        isPublic: !user,
        isFlagship: false,
        status: "extracting",
        progressStep: "Chunking and indexing source passages",
        progressPct: 18,
      })
      .returning();

    if (!pack) {
      await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
      return NextResponse.json({ error: "Could not create study pack." }, { status: 500 });
    }

    const embeddings = await embedChunksBatch(chunks, byok);
    const insertedChunks = await db
      .insert(schema.sourceChunks)
      .values(
        chunks.map((c, idx) => ({
          sourceId: source.id,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          heading: c.heading,
          content: c.content,
          embedding: embeddings[idx] ?? null,
        })),
      )
      .returning();

    const figures = parsed.data.figures ?? [];
    if (figures.length > 0) {
      await db.insert(schema.sourceFigures).values(
        figures.map((fig) => ({
          sourceId: source.id,
          pageNumber: fig.pageNumber,
          label: fig.label,
          caption: fig.caption ?? "",
          bboxJson: fig.bboxJson ?? null,
          dataUrl: fig.dataUrl,
        })),
      );
    }

    await generateStudyPackFromChunks({
      packId: pack.id,
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      title: parsed.data.title.trim(),
      chunks: insertedChunks.map((c) => ({
        id: c.id,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        heading: c.heading,
        content: c.content,
      })),
      figureLabels: figures.map((f) => `${f.label} (p. ${f.pageNumber})`),
      folderContextText,
      byok,
      preReservation: reservation,
    });

    return NextResponse.json({ slug: pack.slug, packId: pack.id, status: "ready" }, { status: 201 });
  } catch (err) {
    await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Create pack error:", err);
    return NextResponse.json({ error: "Failed to generate study pack. Please try again." }, { status: 500 });
  }
}

import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import {
  extractByokFromRequest,
  hashClientIp,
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
        dataUrl: z.string().max(600_000),
      }),
    )
    .max(8)
    .optional(),
});

function isSafePublicUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      h.endsWith(".local") ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  if (!user && !byok) {
    return NextResponse.json(
      { error: "Sign in with Google or email to generate Study Packs, or add your own browser API key in BYOK settings." },
      { status: 401 },
    );
  }

  const parsed = createPackSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a title and either pasted text, PDF pages, or a public URL." },
      { status: 400 },
    );
  }

  let pages = parsed.data.pages ?? [];

  if (parsed.data.kind === "url") {
    if (!parsed.data.url || !isSafePublicUrl(parsed.data.url)) {
      return NextResponse.json({ error: "Enter a valid public https:// URL." }, { status: 400 });
    }
    try {
      const resp = await fetch(parsed.data.url, {
        headers: { "User-Agent": "AlignEdStudyBot/1.0" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!resp.ok) {
        return NextResponse.json({ error: `Could not fetch URL (HTTP ${resp.status}).` }, { status: 400 });
      }
      const html = await resp.text();
      const stripped = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 40_000);
      if (stripped.length < 80) {
        return NextResponse.json(
          { error: "Not enough readable text found at that URL. Try pasting the passage directly." },
          { status: 400 },
        );
      }
      pages = [{ pageNumber: 1, text: stripped }];
    } catch {
      return NextResponse.json(
        { error: "Could not download that URL within 12 seconds. Try pasting the text directly." },
        { status: 400 },
      );
    }
  }

  const combinedText = pages.map((p) => p.text).join("\n\n").trim();
  if (combinedText.length < 60) {
    return NextResponse.json(
      { error: "Add at least a short paragraph (60+ characters) so AlignEd has material to work with." },
      { status: 400 },
    );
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

  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    return NextResponse.json({ error: "No text chunks could be extracted." }, { status: 400 });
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
    return NextResponse.json({ error: "Could not store source material." }, { status: 500 });
  }

  const slugBase =
    parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "study-pack";
  const slug = `${slugBase}-${randomBytes(3).toString("hex")}`;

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
      isPublic: !user, // BYOK guest packs are reachable by their unguessable slug
      isFlagship: false,
      status: "extracting",
      progressStep: "Chunking and indexing source passages",
      progressPct: 18,
    })
    .returning();

  if (!pack) {
    return NextResponse.json({ error: "Could not create study pack." }, { status: 500 });
  }

  try {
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
    });

    return NextResponse.json({ slug: pack.slug, packId: pack.id, status: "ready" }, { status: 201 });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to generate study pack.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

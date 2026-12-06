import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { extractByokFromRequest } from "@/server/ai/gateway";
import { chunkPages, embedChunksBatch, hashSourceText } from "@/server/ai/ingest";
import { fetchSafePublicText } from "@/server/urlFetch";

export const maxDuration = 60;

const DATA_IMAGE_RE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/;

const uploadSourceSchema = z.object({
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
        dataUrl: z.string().max(600_000).regex(DATA_IMAGE_RE),
      }),
    )
    .max(8)
    .optional(),
});

const patchSourceSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(160).optional(),
  folderId: z.string().uuid().nullable().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to save documents to your personal library." },
      { status: 401 },
    );
  }

  const byok = extractByokFromRequest(req);
  const parsed = uploadSourceSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a document title and text, PDF pages, or a public URL." },
      { status: 400 },
    );
  }

  let pages = parsed.data.pages ?? [];
  if (parsed.data.kind === "url") {
    if (!parsed.data.url) {
      return NextResponse.json({ error: "Enter a valid public URL." }, { status: 400 });
    }
    const fetched = await fetchSafePublicText(parsed.data.url);
    if (!fetched.ok) {
      return NextResponse.json({ error: fetched.error }, { status: 400 });
    }
    pages = [{ pageNumber: 1, text: fetched.text }];
  }

  const combinedText = pages.map((p) => p.text).join("\n\n").trim();
  if (combinedText.length < 40) {
    return NextResponse.json(
      { error: "Add at least a short paragraph of text to index." },
      { status: 400 },
    );
  }

  const chunks = chunkPages(pages);
  const db = getDb();

  let folderId: string | null = null;
  if (parsed.data.folderId) {
    const [folder] = await db
      .select({ id: schema.folders.id })
      .from(schema.folders)
      .where(and(eq(schema.folders.id, parsed.data.folderId), eq(schema.folders.userId, user.id)))
      .limit(1);
    if (folder) folderId = folder.id;
  }

  const [source] = await db
    .insert(schema.sources)
    .values({
      userId: user.id,
      folderId,
      title: parsed.data.title.trim(),
      kind: parsed.data.kind,
      rawText: combinedText.slice(0, 200_000),
      pageCount: pages.length,
      fileHash: hashSourceText(combinedText),
    })
    .returning();

  if (!source) {
    return NextResponse.json({ error: "Failed to save source." }, { status: 500 });
  }

  const embeddings = await embedChunksBatch(chunks, byok);
  if (chunks.length > 0) {
    await db.insert(schema.sourceChunks).values(
      chunks.map((c, idx) => ({
        sourceId: source.id,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        heading: c.heading,
        content: c.content,
        embedding: embeddings[idx] ?? null,
      })),
    );
  }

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

  return NextResponse.json(
    {
      source: {
        id: source.id,
        title: source.title,
        kind: source.kind,
        folderId: source.folderId,
        pageCount: source.pageCount,
        createdAt: source.createdAt.toISOString(),
        chunkCount: chunks.length,
      },
    },
    { status: 201 },
  );
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = patchSourceSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid update." }, { status: 400 });

  const db = getDb();
  let folderId = parsed.data.folderId;
  if (folderId) {
    const [folder] = await db
      .select({ id: schema.folders.id })
      .from(schema.folders)
      .where(and(eq(schema.folders.id, folderId), eq(schema.folders.userId, user.id)))
      .limit(1);
    if (!folder) folderId = null;
  }

  const [updated] = await db
    .update(schema.sources)
    .set({
      ...(parsed.data.title ? { title: parsed.data.title.trim() } : {}),
      ...(parsed.data.folderId !== undefined ? { folderId: folderId ?? null } : {}),
    })
    .where(and(eq(schema.sources.id, parsed.data.id), eq(schema.sources.userId, user.id)))
    .returning();

  if (!updated) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  return NextResponse.json({ source: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Valid source ID required." }, { status: 400 });
  }
  const db = getDb();
  await db
    .delete(schema.sources)
    .where(and(eq(schema.sources.id, id), eq(schema.sources.userId, user.id)));
  return NextResponse.json({ ok: true });
}

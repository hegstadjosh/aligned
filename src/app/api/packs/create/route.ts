import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  appendGuestRecentSlug,
  getCurrentUser,
  GUEST_PACKS_COOKIE,
  sessionCookieConfig,
} from "@/server/auth";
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
import { fetchSafePublicText } from "@/server/urlFetch";

export const maxDuration = 60;

const DATA_IMAGE_RE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/;

const createPackSchema = z.object({
  title: z.string().min(1).max(160),
  folderId: z.string().uuid().nullable().optional(),
  kind: z.enum(["paste", "pdf", "url", "sources"]),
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
  sourceIds: z.array(z.string().uuid()).min(1).max(8).optional(),
  figures: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1),
        label: z.string().min(1).max(120),
        caption: z.string().max(400).optional(),
        bboxJson: z.unknown().optional(),
        dataUrl: z
          .string()
          .max(600_000)
          .regex(DATA_IMAGE_RE, "Only base64 PNG, JPEG, or WebP images are allowed."),
      }),
    )
    .max(8)
    .optional(),
  guideStyle: z.enum(["full", "condensed", "exam"]).default("full"),
  visualPreference: z
    .enum(["auto", "concept_map", "comparison_matrix", "process_stepper", "quantitative"])
    .default("auto"),
  cardCount: z.number().int().min(6).max(20).default(10),
  difficulty: z.enum(["Foundations", "Intermediate", "Advanced"]).optional(),
  focusPrompt: z.string().max(500).optional(),
  includeAudio: z.boolean().default(true),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = createPackSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a title and valid pasted text, PDF pages, library sources, or a public URL." },
      { status: 400 },
    );
  }

  if (parsed.data.kind === "sources" && !user) {
    return NextResponse.json(
      { error: "Sign in to synthesize study kits from saved library documents." },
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

    let sourceIdForPack: string;
    let insertedChunks: Array<{
      id: string;
      pageNumber: number;
      chunkIndex: number;
      heading: string;
      content: string;
    }> = [];
    let figureLabels: string[] = [];

    if (parsed.data.kind === "sources" && user && parsed.data.sourceIds?.length) {
      const ownedSources = await db
        .select()
        .from(schema.sources)
        .where(
          and(
            eq(schema.sources.userId, user.id),
            inArray(schema.sources.id, parsed.data.sourceIds),
          ),
        );

      if (ownedSources.length === 0) {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
        return NextResponse.json({ error: "Selected library documents were not found." }, { status: 404 });
      }

      if (ownedSources.length === 1) {
        sourceIdForPack = ownedSources[0]!.id;
        const existingChunks = await db
          .select({
            id: schema.sourceChunks.id,
            pageNumber: schema.sourceChunks.pageNumber,
            chunkIndex: schema.sourceChunks.chunkIndex,
            heading: schema.sourceChunks.heading,
            content: schema.sourceChunks.content,
          })
          .from(schema.sourceChunks)
          .where(eq(schema.sourceChunks.sourceId, sourceIdForPack))
          .orderBy(asc(schema.sourceChunks.chunkIndex));
        insertedChunks = existingChunks;

        const existingFigs = await db
          .select({ label: schema.sourceFigures.label, pageNumber: schema.sourceFigures.pageNumber })
          .from(schema.sourceFigures)
          .where(eq(schema.sourceFigures.sourceId, sourceIdForPack));
        figureLabels = existingFigs.map((f) => `${f.label} (p. ${f.pageNumber})`);
      } else {
        // Multi-document synthesis: combine chunks from selected library documents into a unified pack source
        const combinedText = ownedSources
          .map((s) => `# ${s.title}\n\n${s.rawText.slice(0, 24_000)}`)
          .join("\n\n");
        const [synthSource] = await db
          .insert(schema.sources)
          .values({
            userId: user.id,
            folderId,
            title: parsed.data.title.trim(),
            kind: "paste",
            rawText: combinedText.slice(0, 200_000),
            pageCount: ownedSources.reduce((acc, s) => acc + s.pageCount, 0),
            fileHash: hashSourceText(combinedText),
          })
          .returning();

        if (!synthSource) {
          await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
          return NextResponse.json({ error: "Could not combine selected documents." }, { status: 500 });
        }
        sourceIdForPack = synthSource.id;

        const pages = ownedSources.map((s, idx) => ({
          pageNumber: idx + 1,
          text: `# ${s.title}\n\n${s.rawText.slice(0, 24_000)}`,
        }));
        const chunks = chunkPages(pages);
        const embeddings = await embedChunksBatch(chunks, byok);
        insertedChunks = await db
          .insert(schema.sourceChunks)
          .values(
            chunks.map((c, idx) => ({
              sourceId: synthSource.id,
              pageNumber: c.pageNumber,
              chunkIndex: c.chunkIndex,
              heading: c.heading,
              content: c.content,
              embedding: embeddings[idx] ?? null,
            })),
          )
          .returning({
            id: schema.sourceChunks.id,
            pageNumber: schema.sourceChunks.pageNumber,
            chunkIndex: schema.sourceChunks.chunkIndex,
            heading: schema.sourceChunks.heading,
            content: schema.sourceChunks.content,
          });
      }
    } else {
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
      sourceIdForPack = source.id;

      const embeddings = await embedChunksBatch(chunks, byok);
      insertedChunks = await db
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
        .returning({
          id: schema.sourceChunks.id,
          pageNumber: schema.sourceChunks.pageNumber,
          chunkIndex: schema.sourceChunks.chunkIndex,
          heading: schema.sourceChunks.heading,
          content: schema.sourceChunks.content,
        });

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
        figureLabels = figures.map((f) => `${f.label} (p. ${f.pageNumber})`);
      }
    }

    const slugBase =
      parsed.data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "study-kit";
    const suffix = user ? randomBytes(3).toString("hex") : randomBytes(12).toString("base64url");
    const slug = `${slugBase}-${suffix}`;

    const [pack] = await db
      .insert(schema.packs)
      .values({
        userId: user?.id ?? null,
        folderId,
        sourceId: sourceIdForPack,
        slug,
        title: parsed.data.title.trim(),
        subtitle: "Building study guide, visual breakdown, practice exam, flashcards, and audio seminar...",
        subject: "Study Kit",
        isPublic: !user,
        isFlagship: false,
        status: "extracting",
        progressStep: "Indexing your reading passages",
        progressPct: 18,
      })
      .returning();

    if (!pack) {
      await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
      return NextResponse.json({ error: "Could not create study kit." }, { status: 500 });
    }

    await generateStudyPackFromChunks({
      packId: pack.id,
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      title: parsed.data.title.trim(),
      chunks: insertedChunks,
      figureLabels,
      folderContextText,
      byok,
      preReservation: reservation,
      options: {
        guideStyle: parsed.data.guideStyle,
        visualPreference: parsed.data.visualPreference,
        cardCount: parsed.data.cardCount,
        difficulty: parsed.data.difficulty,
        focusPrompt: parsed.data.focusPrompt,
        includeAudio: parsed.data.includeAudio,
      },
    });

    const response = NextResponse.json(
      { slug: pack.slug, packId: pack.id, status: "ready" },
      { status: 201 },
    );

    if (!user) {
      const signedGuestCookie = await appendGuestRecentSlug(pack.slug);
      response.cookies.set(GUEST_PACKS_COOKIE, signedGuestCookie, sessionCookieConfig());
    }

    return response;
  } catch (err) {
    await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Create study kit error:", err);
    return NextResponse.json(
      { error: "Failed to generate study kit. Please try again." },
      { status: 500 },
    );
  }
}

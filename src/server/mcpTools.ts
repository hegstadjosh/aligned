import "server-only";
import { randomBytes } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/server/db";
import type { SessionUser } from "@/server/auth";
import {
  chunkPages,
  embedChunksBatch,
  hashSourceText,
  hybridSearchChunks,
  resolveFolderContextChain,
} from "@/server/ai/ingest";
import { generateStudyPackFromChunks } from "@/server/ai/generator";
import { enforceAndReserveSpend, settleSpend, SpendGuardError } from "@/server/ai/gateway";
import {
  computeConceptMastery,
  createInitialFsrsState,
  type FsrsPhase,
  type FsrsRating,
  type FsrsState,
  scheduleFsrs,
} from "@/lib/fsrs";
import { createPackShareLink, getHydratedPackBySlug } from "@/server/packs";

export interface McpCtx {
  user: SessionUser;
  agentName: string;
  origin: string;
  ipHash: string;
}

function textResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function registerAlignedMcpTools(server: McpServer, getCtx: () => McpCtx) {
  server.tool(
    "list_folders",
    "List your AlignEd folders and their inherited curriculum context notes.",
    {},
    async () => {
      const { user } = getCtx();
      const db = getDb();
      const rows = await db
        .select()
        .from(schema.folders)
        .where(eq(schema.folders.userId, user.id))
        .orderBy(asc(schema.folders.sortOrder), asc(schema.folders.createdAt));
      return textResult({ folders: rows });
    },
  );

  server.tool(
    "set_folder_context",
    "Create or update a folder's curriculum context memory note (inherited by all packs and tutor chats inside that folder).",
    {
      folderId: z.string().uuid().optional(),
      name: z.string().min(1).max(80).optional(),
      contextNote: z.string().max(4000),
    },
    async ({ folderId, name, contextNote }) => {
      const { user } = getCtx();
      const db = getDb();
      if (folderId) {
        const [updated] = await db
          .update(schema.folders)
          .set({ contextNote: contextNote.trim(), ...(name ? { name: name.trim() } : {}) })
          .where(and(eq(schema.folders.id, folderId), eq(schema.folders.userId, user.id)))
          .returning();
        if (!updated) return textResult({ error: "Folder not found." });
        return textResult({ folder: updated });
      }
      const folderName = (name || "New Course Folder").trim();
      const slug =
        folderName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 48) || "folder";
      const [created] = await db
        .insert(schema.folders)
        .values({
          userId: user.id,
          name: folderName,
          slug,
          contextNote: contextNote.trim(),
        })
        .returning();
      return textResult({ folder: created });
    },
  );

  server.tool(
    "list_packs",
    "List your Study Packs and AlignEd's flagship public courses.",
    {},
    async () => {
      const { user, origin } = getCtx();
      const db = getDb();
      const rows = await db
        .select({
          id: schema.packs.id,
          slug: schema.packs.slug,
          title: schema.packs.title,
          subject: schema.packs.subject,
          isFlagship: schema.packs.isFlagship,
          status: schema.packs.status,
          folderId: schema.packs.folderId,
          updatedAt: schema.packs.updatedAt,
        })
        .from(schema.packs)
        .where(or(eq(schema.packs.userId, user.id), eq(schema.packs.isFlagship, true)))
        .orderBy(desc(schema.packs.updatedAt));
      return textResult({
        packs: rows.map((p) => ({ ...p, url: `${origin}/pack/${p.slug}` })),
      });
    },
  );

  server.tool(
    "get_pack",
    "Read a full Study Pack including its study guide, interactive lab config, Lead-and-Reveal problem set, and concept mastery.",
    { slug: z.string().min(1) },
    async ({ slug }) => {
      const { user } = getCtx();
      const pack = await getHydratedPackBySlug(slug, user.id);
      if (!pack) return textResult({ error: "Pack not found." });
      return textResult(pack);
    },
  );

  server.tool(
    "search_sources",
    "Run hybrid vector + keyword search over a Study Pack's source passages.",
    {
      packSlug: z.string().min(1),
      query: z.string().min(1),
      limit: z.number().int().min(1).max(10).default(5),
    },
    async ({ packSlug, query, limit }) => {
      const { user } = getCtx();
      const pack = await getHydratedPackBySlug(packSlug, user.id);
      if (!pack || !pack.sourceId) return textResult({ error: "Pack source not found." });
      const chunks = await hybridSearchChunks({ sourceId: pack.sourceId, query, limit });
      return textResult({ packSlug, query, matches: chunks });
    },
  );

  server.tool(
    "create_pack_from_text",
    "Ingest notes, a syllabus, or reading text and generate a complete Study Pack (cited guide, interactive lab, worked problems, and FSRS-5 review items).",
    {
      title: z.string().min(1).max(140),
      text: z.string().min(60).max(50_000),
      folderId: z.string().uuid().optional(),
    },
    async ({ title, text, folderId }) => {
      const { user, origin, ipHash } = getCtx();
      const db = getDb();
      const pages = [{ pageNumber: 1, text }];
      const chunks = chunkPages(pages);

      let resolvedFolderId: string | null = null;
      let folderContextText = "";
      if (folderId) {
        const chain = await resolveFolderContextChain(user.id, folderId);
        if (chain.length > 0) {
          resolvedFolderId = folderId;
          folderContextText = chain
            .filter((f) => f.contextNote.trim())
            .map((f) => `[${f.name}] ${f.contextNote}`)
            .join("\n");
        }
      }

      let reservation;
      try {
        reservation = await enforceAndReserveSpend({
          userId: user.id,
          tier: user.tier,
          packsGenerated: user.packsGenerated,
          tutorTurnsUsed: user.tutorTurnsUsed,
          ipHash,
          kind: "pack",
          operation: "mcp_create_pack",
          estimatedMicrodollars: 35_000,
          byok: null,
        });
      } catch (err) {
        if (err instanceof SpendGuardError) {
          return textResult({ error: err.message, code: err.code });
        }
        throw err;
      }

      try {
        const [source] = await db
          .insert(schema.sources)
          .values({
            userId: user.id,
            folderId: resolvedFolderId,
            title: title.trim(),
            kind: "paste",
            rawText: text,
            pageCount: 1,
            fileHash: hashSourceText(text),
          })
          .returning();
        if (!source) {
          await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
          return textResult({ error: "Failed to store source." });
        }

        const slugBase =
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 40) || "pack";
        const slug = `${slugBase}-${randomBytes(3).toString("hex")}`;

        const [pack] = await db
          .insert(schema.packs)
          .values({
            userId: user.id,
            folderId: resolvedFolderId,
            sourceId: source.id,
            slug,
            title: title.trim(),
            status: "extracting",
            progressStep: "Indexing passages",
            progressPct: 20,
          })
          .returning();
        if (!pack) {
          await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
          return textResult({ error: "Failed to create pack." });
        }

        const embeddings = await embedChunksBatch(chunks, null);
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

        const bundle = await generateStudyPackFromChunks({
          packId: pack.id,
          userId: user.id,
          tier: user.tier,
          packsGenerated: user.packsGenerated,
          tutorTurnsUsed: user.tutorTurnsUsed,
          ipHash,
          title: title.trim(),
          chunks: insertedChunks.map((c) => ({
            id: c.id,
            pageNumber: c.pageNumber,
            chunkIndex: c.chunkIndex,
            heading: c.heading,
            content: c.content,
          })),
          figureLabels: [],
          folderContextText,
          byok: null,
          preReservation: reservation,
        });

        return textResult({
          slug,
          url: `${origin}/pack/${slug}`,
          title: bundle.title,
          labType: bundle.interactiveLab.type,
          problems: bundle.problemSet.problems.length,
          reviewItems: bundle.reviewItems.length,
        });
      } catch (err) {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, succeeded: false });
        if (err instanceof SpendGuardError) {
          return textResult({ error: err.message, code: err.code });
        }
        return textResult({ error: "Failed to generate study pack." });
      }
    },
  );

  server.tool(
    "get_due_reviews",
    "Fetch multi-type FSRS-5 review items (flashcards, MCQs, cloze, mini-problems) currently due across your library or a specific pack.",
    {
      packSlug: z.string().optional(),
      limit: z.number().int().min(1).max(30).default(12),
    },
    async ({ packSlug, limit }) => {
      const { user } = getCtx();
      const db = getDb();
      const now = new Date();
      const accessiblePacks = await db
        .select({ id: schema.packs.id, slug: schema.packs.slug, title: schema.packs.title })
        .from(schema.packs)
        .where(
          packSlug
            ? and(
                eq(schema.packs.slug, packSlug),
                or(eq(schema.packs.userId, user.id), eq(schema.packs.isFlagship, true)),
              )
            : or(eq(schema.packs.userId, user.id), eq(schema.packs.isFlagship, true)),
        );

      const due: Array<Record<string, unknown>> = [];
      for (const p of accessiblePacks) {
        const hydrated = await getHydratedPackBySlug(p.slug, user.id);
        if (!hydrated) continue;
        for (const item of hydrated.reviewItems) {
          if (new Date(item.fsrs.dueAt).getTime() <= now.getTime()) {
            due.push({
              reviewItemId: item.id,
              packSlug: p.slug,
              packTitle: p.title,
              conceptKey: item.conceptKey,
              conceptLabel: item.conceptLabel,
              kind: item.kind,
              prompt: item.prompt,
              phase: item.fsrs.phase,
            });
          }
          if (due.length >= limit) break;
        }
        if (due.length >= limit) break;
      }
      return textResult({ dueCount: due.length, items: due });
    },
  );

  server.tool(
    "submit_review",
    "Record an FSRS-5 review rating (1=Again, 2=Hard, 3=Good, 4=Easy) after quizzing the learner.",
    {
      reviewItemId: z.string().uuid(),
      rating: z.number().int().min(1).max(4),
    },
    async ({ reviewItemId, rating }) => {
      const { user } = getCtx();
      const db = getDb();
      const [row] = await db
        .select({
          item: schema.reviewItems,
          packUserId: schema.packs.userId,
          packIsPublic: schema.packs.isPublic,
          packIsFlagship: schema.packs.isFlagship,
        })
        .from(schema.reviewItems)
        .innerJoin(schema.packs, eq(schema.reviewItems.packId, schema.packs.id))
        .where(eq(schema.reviewItems.id, reviewItemId))
        .limit(1);
      if (
        !row ||
        (!row.packIsFlagship && !row.packIsPublic && row.packUserId !== user.id)
      ) {
        return textResult({ error: "Review item not found." });
      }
      const item = row.item;

      const now = new Date();
      const [existing] = await db
        .select()
        .from(schema.reviewStates)
        .where(
          and(
            eq(schema.reviewStates.userId, user.id),
            eq(schema.reviewStates.reviewItemId, item.id),
          ),
        )
        .limit(1);

      const prev: FsrsState = existing
        ? {
            phase: existing.phase as FsrsPhase,
            stability: existing.stability,
            difficulty: existing.difficulty,
            elapsedDays: existing.elapsedDays,
            scheduledDays: existing.scheduledDays,
            reps: existing.reps,
            lapses: existing.lapses,
            dueAt: existing.dueAt,
            lastReviewedAt: existing.lastReviewedAt,
          }
        : createInitialFsrsState(now);

      const next = scheduleFsrs(prev, rating as FsrsRating, now);
      await db
        .insert(schema.reviewStates)
        .values({
          userId: user.id,
          reviewItemId: item.id,
          packId: item.packId,
          conceptKey: item.conceptKey,
          phase: next.phase,
          stability: next.stability,
          difficulty: next.difficulty,
          elapsedDays: next.elapsedDays,
          scheduledDays: next.scheduledDays,
          reps: next.reps,
          lapses: next.lapses,
          dueAt: next.dueAt,
          lastReviewedAt: next.lastReviewedAt,
        })
        .onConflictDoUpdate({
          target: [schema.reviewStates.userId, schema.reviewStates.reviewItemId],
          set: {
            phase: next.phase,
            stability: next.stability,
            difficulty: next.difficulty,
            elapsedDays: next.elapsedDays,
            scheduledDays: next.scheduledDays,
            reps: next.reps,
            lapses: next.lapses,
            dueAt: next.dueAt,
            lastReviewedAt: next.lastReviewedAt,
          },
        });

      return textResult({
        reviewItemId,
        rating,
        phase: next.phase,
        nextDueAt: next.dueAt.toISOString(),
        scheduledDays: next.scheduledDays,
      });
    },
  );

  server.tool(
    "get_struggling_concepts",
    "Read the learner's lowest-mastery concepts across their library so you can target explanations or generate focused practice.",
    { limit: z.number().int().min(1).max(15).default(8) },
    async ({ limit }) => {
      const { user } = getCtx();
      const db = getDb();
      const packs = await db
        .select({ slug: schema.packs.slug, title: schema.packs.title })
        .from(schema.packs)
        .where(or(eq(schema.packs.userId, user.id), eq(schema.packs.isFlagship, true)));

      const allConcepts: Array<{
        packSlug: string;
        packTitle: string;
        conceptKey: string;
        conceptLabel: string;
        masteryPct: number;
        dueItems: number;
        totalItems: number;
      }> = [];

      for (const p of packs) {
        const hydrated = await getHydratedPackBySlug(p.slug, user.id);
        if (!hydrated) continue;
        const map = new Map<string, FsrsState>();
        for (const r of hydrated.reviewItems) {
          map.set(r.id, {
            phase: r.fsrs.phase,
            stability: r.fsrs.stability,
            difficulty: r.fsrs.difficulty,
            elapsedDays: r.fsrs.elapsedDays,
            scheduledDays: r.fsrs.scheduledDays,
            reps: r.fsrs.reps,
            lapses: r.fsrs.lapses,
            dueAt: new Date(r.fsrs.dueAt),
            lastReviewedAt: r.fsrs.lastReviewedAt ? new Date(r.fsrs.lastReviewedAt) : null,
          });
        }
        const summaries = computeConceptMastery(
          hydrated.reviewItems.map((r) => ({
            id: r.id,
            conceptKey: r.conceptKey,
            conceptLabel: r.conceptLabel,
          })),
          map,
        );
        for (const s of summaries) {
          allConcepts.push({
            packSlug: p.slug,
            packTitle: p.title,
            conceptKey: s.conceptKey,
            conceptLabel: s.conceptLabel,
            masteryPct: s.masteryPct,
            dueItems: s.dueItems,
            totalItems: s.totalItems,
          });
        }
      }

      allConcepts.sort((a, b) => a.masteryPct - b.masteryPct);
      return textResult({ concepts: allConcepts.slice(0, limit) });
    },
  );

  server.tool(
    "create_share_link",
    "Create a public link (/s/[token]) so anyone can view, interact with, or fork a Study Pack.",
    {
      packSlug: z.string().min(1),
      permission: z.enum(["view", "interact", "fork"]).default("fork"),
    },
    async ({ packSlug, permission }) => {
      const { user, origin } = getCtx();
      const pack = await getHydratedPackBySlug(packSlug, user.id);
      if (!pack) return textResult({ error: "Pack not found." });
      const created = await createPackShareLink(pack.id, user.id, permission);
      if (!created) return textResult({ error: "Could not share this pack." });
      return textResult({
        url: `${origin}/s/${created.token}`,
        token: created.token,
        permission: created.permission,
      });
    },
  );
}

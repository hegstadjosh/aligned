import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { extractByokFromRequest } from "@/server/ai/gateway";
import { hybridSearchAcrossSources } from "@/server/ai/ingest";

const searchSchema = z.object({
  query: z.string().min(2).max(400),
  folderId: z.string().uuid().optional(),
  includeExamples: z.boolean().default(false),
  limit: z.number().int().min(1).max(15).default(8),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const byok = extractByokFromRequest(req);

  const parsed = searchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter at least 2 characters to search." }, { status: 400 });
  }

  const db = getDb();
  const sourceIds = new Set<string>();
  const sourceToPackSlug = new Map<string, string>();

  if (user) {
    const userSources = await db
      .select({ id: schema.sources.id })
      .from(schema.sources)
      .where(
        parsed.data.folderId
          ? and(
              eq(schema.sources.userId, user.id),
              eq(schema.sources.folderId, parsed.data.folderId),
            )
          : eq(schema.sources.userId, user.id),
      );
    for (const s of userSources) sourceIds.add(s.id);

    const userPacks = await db
      .select({ slug: schema.packs.slug, sourceId: schema.packs.sourceId })
      .from(schema.packs)
      .where(eq(schema.packs.userId, user.id));
    for (const p of userPacks) {
      if (p.sourceId) sourceToPackSlug.set(p.sourceId, p.slug);
    }
  } else if (guestSlugs.length > 0) {
    const guestPacks = await db
      .select({ slug: schema.packs.slug, sourceId: schema.packs.sourceId })
      .from(schema.packs)
      .where(inArray(schema.packs.slug, guestSlugs));
    for (const p of guestPacks) {
      if (p.sourceId) {
        sourceIds.add(p.sourceId);
        sourceToPackSlug.set(p.sourceId, p.slug);
      }
    }
  }

  if (parsed.data.includeExamples || sourceIds.size === 0) {
    const flagships = await db
      .select({ slug: schema.packs.slug, sourceId: schema.packs.sourceId })
      .from(schema.packs)
      .where(and(eq(schema.packs.isFlagship, true), eq(schema.packs.status, "ready")));
    for (const p of flagships) {
      if (p.sourceId) {
        sourceIds.add(p.sourceId);
        sourceToPackSlug.set(p.sourceId, p.slug);
      }
    }
  }

  const hits = await hybridSearchAcrossSources({
    sourceIds: Array.from(sourceIds),
    query: parsed.data.query,
    limit: parsed.data.limit,
    byok,
  });

  return NextResponse.json({
    results: hits.map((h) => ({
      id: h.id,
      sourceId: h.sourceId,
      sourceTitle: h.sourceTitle,
      packSlug: sourceToPackSlug.get(h.sourceId) ?? null,
      pageNumber: h.pageNumber,
      chunkIndex: h.chunkIndex,
      heading: h.heading,
      snippet: h.content.slice(0, 320),
      score: Math.round(h.score * 100) / 100,
    })),
  });
}

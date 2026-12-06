import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import type { StudyGuideData, ProblemSetData, ReviewItemPrompt } from "@/lib/schemas/pack";
import type { InteractiveLabData } from "@/lib/schemas/labs";
import {
  computeConceptMastery,
  createInitialFsrsState,
  type FsrsPhase,
  type FsrsState,
} from "@/lib/fsrs";

export interface HydratedPack {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  subject: string;
  difficulty: string;
  isPublic: boolean;
  isFlagship: boolean;
  userId: string | null;
  folderId: string | null;
  sourceId: string | null;
  status: string;
  progressStep: string;
  progressPct: number;
  createdAt: string;
  studyGuide: StudyGuideData | null;
  interactiveLabs: InteractiveLabData[];
  problemSet: ProblemSetData | null;
  reviewItems: Array<{
    id: string;
    conceptKey: string;
    conceptLabel: string;
    kind: string;
    prompt: ReviewItemPrompt;
    fsrs: {
      phase: FsrsPhase;
      stability: number;
      difficulty: number;
      elapsedDays: number;
      scheduledDays: number;
      reps: number;
      lapses: number;
      dueAt: string;
      lastReviewedAt: string | null;
    };
  }>;
  conceptMastery: ReturnType<typeof computeConceptMastery>;
  sourceChunks: Array<{
    id: string;
    pageNumber: number;
    chunkIndex: number;
    heading: string;
    content: string;
  }>;
  figures: Array<{
    id: string;
    pageNumber: number;
    label: string;
    caption: string;
    dataUrl: string;
  }>;
}

export async function listFlagshipPacks() {
  const db = getDb();
  return db
    .select({
      id: schema.packs.id,
      slug: schema.packs.slug,
      title: schema.packs.title,
      subtitle: schema.packs.subtitle,
      subject: schema.packs.subject,
      difficulty: schema.packs.difficulty,
      summaryJson: schema.packs.summaryJson,
      createdAt: schema.packs.createdAt,
    })
    .from(schema.packs)
    .where(and(eq(schema.packs.isFlagship, true), eq(schema.packs.status, "ready")))
    .orderBy(asc(schema.packs.createdAt));
}

export async function listStudioSidebar(userId: string | null) {
  const db = getDb();
  const flagships = await listFlagshipPacks();

  if (!userId) {
    return {
      folders: [] as Array<{
        id: string;
        parentId: string | null;
        name: string;
        slug: string;
        contextNote: string;
      }>,
      userPacks: [] as Array<{
        id: string;
        slug: string;
        title: string;
        subject: string;
        folderId: string | null;
        status: string;
        progressPct: number;
      }>,
      flagships,
    };
  }

  const [userFolders, userPacks] = await Promise.all([
    db
      .select({
        id: schema.folders.id,
        parentId: schema.folders.parentId,
        name: schema.folders.name,
        slug: schema.folders.slug,
        contextNote: schema.folders.contextNote,
      })
      .from(schema.folders)
      .where(eq(schema.folders.userId, userId))
      .orderBy(asc(schema.folders.sortOrder), asc(schema.folders.createdAt)),
    db
      .select({
        id: schema.packs.id,
        slug: schema.packs.slug,
        title: schema.packs.title,
        subject: schema.packs.subject,
        folderId: schema.packs.folderId,
        status: schema.packs.status,
        progressPct: schema.packs.progressPct,
      })
      .from(schema.packs)
      .where(and(eq(schema.packs.userId, userId), eq(schema.packs.isFlagship, false)))
      .orderBy(desc(schema.packs.updatedAt)),
  ]);

  return { folders: userFolders, userPacks, flagships };
}

export async function getHydratedPackBySlug(
  slug: string,
  viewerUserId: string | null,
  allowUnlisted = false,
): Promise<HydratedPack | null> {
  const db = getDb();
  const [pack] = await db
    .select()
    .from(schema.packs)
    .where(eq(schema.packs.slug, slug))
    .limit(1);

  if (!pack) return null;

  const isOwner = Boolean(viewerUserId && pack.userId === viewerUserId);
  if (!pack.isFlagship && !pack.isPublic && !isOwner && !allowUnlisted) {
    return null;
  }

  const [artRows, revRows, chunkRows, figRows, stateRows] = await Promise.all([
    db
      .select()
      .from(schema.artifacts)
      .where(eq(schema.artifacts.packId, pack.id))
      .orderBy(asc(schema.artifacts.orderIndex)),
    db
      .select()
      .from(schema.reviewItems)
      .where(eq(schema.reviewItems.packId, pack.id))
      .orderBy(asc(schema.reviewItems.orderIndex)),
    pack.sourceId
      ? db
          .select({
            id: schema.sourceChunks.id,
            pageNumber: schema.sourceChunks.pageNumber,
            chunkIndex: schema.sourceChunks.chunkIndex,
            heading: schema.sourceChunks.heading,
            content: schema.sourceChunks.content,
          })
          .from(schema.sourceChunks)
          .where(eq(schema.sourceChunks.sourceId, pack.sourceId))
          .orderBy(asc(schema.sourceChunks.chunkIndex))
      : Promise.resolve([]),
    pack.sourceId
      ? db
          .select({
            id: schema.sourceFigures.id,
            pageNumber: schema.sourceFigures.pageNumber,
            label: schema.sourceFigures.label,
            caption: schema.sourceFigures.caption,
            dataUrl: schema.sourceFigures.dataUrl,
          })
          .from(schema.sourceFigures)
          .where(eq(schema.sourceFigures.sourceId, pack.sourceId))
          .orderBy(asc(schema.sourceFigures.pageNumber))
      : Promise.resolve([]),
    viewerUserId
      ? db
          .select()
          .from(schema.reviewStates)
          .where(
            and(
              eq(schema.reviewStates.userId, viewerUserId),
              eq(schema.reviewStates.packId, pack.id),
            ),
          )
      : Promise.resolve([]),
  ]);

  let studyGuide: StudyGuideData | null = null;
  const interactiveLabs: InteractiveLabData[] = [];
  let problemSet: ProblemSetData | null = null;

  for (const a of artRows) {
    if (a.kind === "study_guide") studyGuide = a.contentJson as StudyGuideData;
    else if (a.kind === "interactive_lab") interactiveLabs.push(a.contentJson as InteractiveLabData);
    else if (a.kind === "problem_set") problemSet = a.contentJson as ProblemSetData;
  }

  const stateMap = new Map<string, FsrsState>();
  for (const s of stateRows) {
    stateMap.set(s.reviewItemId, {
      phase: s.phase as FsrsPhase,
      stability: s.stability,
      difficulty: s.difficulty,
      elapsedDays: s.elapsedDays,
      scheduledDays: s.scheduledDays,
      reps: s.reps,
      lapses: s.lapses,
      dueAt: s.dueAt,
      lastReviewedAt: s.lastReviewedAt,
    });
  }

  const now = new Date();
  const hydratedReviewItems = revRows.map((item) => {
    const st = stateMap.get(item.id) ?? createInitialFsrsState(now);
    return {
      id: item.id,
      conceptKey: item.conceptKey,
      conceptLabel: item.conceptLabel,
      kind: item.kind,
      prompt: item.promptJson as ReviewItemPrompt,
      fsrs: {
        phase: st.phase,
        stability: st.stability,
        difficulty: st.difficulty,
        elapsedDays: st.elapsedDays,
        scheduledDays: st.scheduledDays,
        reps: st.reps,
        lapses: st.lapses,
        dueAt: st.dueAt.toISOString(),
        lastReviewedAt: st.lastReviewedAt ? st.lastReviewedAt.toISOString() : null,
      },
    };
  });

  const conceptMastery = computeConceptMastery(
    revRows.map((r) => ({ id: r.id, conceptKey: r.conceptKey, conceptLabel: r.conceptLabel })),
    stateMap,
    now,
  );

  return {
    id: pack.id,
    slug: pack.slug,
    title: pack.title,
    subtitle: pack.subtitle,
    subject: pack.subject,
    difficulty: pack.difficulty,
    isPublic: pack.isPublic,
    isFlagship: pack.isFlagship,
    userId: pack.userId,
    folderId: pack.folderId,
    sourceId: pack.sourceId,
    status: pack.status,
    progressStep: pack.progressStep,
    progressPct: pack.progressPct,
    createdAt: pack.createdAt.toISOString(),
    studyGuide,
    interactiveLabs,
    problemSet,
    reviewItems: hydratedReviewItems,
    conceptMastery,
    sourceChunks: chunkRows,
    figures: figRows,
  };
}

export async function createPackShareLink(
  packId: string,
  userId: string,
  permission: "view" | "interact" | "fork" = "fork",
) {
  const db = getDb();
  const [pack] = await db
    .select()
    .from(schema.packs)
    .where(and(eq(schema.packs.id, packId), or(eq(schema.packs.userId, userId), eq(schema.packs.isFlagship, true))))
    .limit(1);
  if (!pack) return null;

  const token = randomBytes(9).toString("base64url");
  await db.insert(schema.shareLinks).values({
    token,
    packId: pack.id,
    createdById: userId,
    permission,
  });

  return { token, packSlug: pack.slug, permission };
}

export async function forkPackForUser(sourcePackId: string, targetUserId: string) {
  const db = getDb();
  const [orig] = await db
    .select()
    .from(schema.packs)
    .where(eq(schema.packs.id, sourcePackId))
    .limit(1);
  if (!orig) return null;

  const slugBase = orig.slug.replace(/-[a-z0-9]{6}$/, "");
  const newSlug = `${slugBase}-${randomBytes(3).toString("hex")}`;

  const [forked] = await db
    .insert(schema.packs)
    .values({
      userId: targetUserId,
      sourceId: orig.sourceId,
      slug: newSlug,
      title: orig.title,
      subtitle: orig.subtitle,
      subject: orig.subject,
      difficulty: orig.difficulty,
      isPublic: false,
      isFlagship: false,
      forkedFromId: orig.id,
      status: orig.status,
      progressStep: orig.progressStep,
      progressPct: orig.progressPct,
      summaryJson: orig.summaryJson,
    })
    .returning();

  if (!forked) return null;

  const [origArts, origItems] = await Promise.all([
    db.select().from(schema.artifacts).where(eq(schema.artifacts.packId, orig.id)),
    db.select().from(schema.reviewItems).where(eq(schema.reviewItems.packId, orig.id)),
  ]);

  if (origArts.length > 0) {
    await db.insert(schema.artifacts).values(
      origArts.map((a) => ({
        packId: forked.id,
        kind: a.kind,
        title: a.title,
        orderIndex: a.orderIndex,
        contentJson: a.contentJson,
        sourceChunkIds: a.sourceChunkIds,
      })),
    );
  }

  if (origItems.length > 0) {
    await db.insert(schema.reviewItems).values(
      origItems.map((r) => ({
        packId: forked.id,
        conceptKey: r.conceptKey,
        conceptLabel: r.conceptLabel,
        kind: r.kind,
        promptJson: r.promptJson,
        orderIndex: r.orderIndex,
      })),
    );
  }

  return forked;
}

export async function getSharedPackByToken(token: string, viewerUserId: string | null) {
  const db = getDb();
  const [link] = await db
    .select()
    .from(schema.shareLinks)
    .where(and(eq(schema.shareLinks.token, token), isNull(schema.shareLinks.revokedAt)))
    .limit(1);
  if (!link) return null;
  if (link.expiresAt && link.expiresAt.getTime() < Date.now()) return null;

  const [packRow] = await db
    .select({ slug: schema.packs.slug })
    .from(schema.packs)
    .where(eq(schema.packs.id, link.packId))
    .limit(1);
  if (!packRow) return null;

  await db
    .update(schema.shareLinks)
    .set({ viewsCount: link.viewsCount + 1 })
    .where(eq(schema.shareLinks.token, token));

  const pack = await getHydratedPackBySlug(packRow.slug, viewerUserId, true);
  if (!pack) return null;

  return {
    token: link.token,
    permission: link.permission as "view" | "interact" | "fork",
    viewsCount: link.viewsCount + 1,
    pack,
  };
}

import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import type {
  AudioBriefingData,
  ProblemSetData,
  ReviewItemPrompt,
  StudyGuideData,
} from "@/lib/schemas/pack";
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
  audioBriefing: AudioBriefingData | null;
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

export interface LibraryPackSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  subject: string;
  difficulty: string;
  folderId: string | null;
  sourceId: string | null;
  status: string;
  progressPct: number;
  isFlagship: boolean;
  updatedAt: string;
}

export interface LibrarySourceSummary {
  id: string;
  title: string;
  kind: string;
  folderId: string | null;
  pageCount: number;
  createdAt: string;
}

export interface LibraryFolderSummary {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  contextNote: string;
}

export interface WorkspaceNavData {
  folders: LibraryFolderSummary[];
  userPacks: LibraryPackSummary[];
  guestPacks: LibraryPackSummary[];
  flagships: LibraryPackSummary[];
}

export async function listFlagshipPacks(): Promise<LibraryPackSummary[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.packs.id,
      slug: schema.packs.slug,
      title: schema.packs.title,
      subtitle: schema.packs.subtitle,
      subject: schema.packs.subject,
      difficulty: schema.packs.difficulty,
      folderId: schema.packs.folderId,
      sourceId: schema.packs.sourceId,
      status: schema.packs.status,
      progressPct: schema.packs.progressPct,
      isFlagship: schema.packs.isFlagship,
      updatedAt: schema.packs.updatedAt,
    })
    .from(schema.packs)
    .where(and(eq(schema.packs.isFlagship, true), eq(schema.packs.status, "ready")))
    .orderBy(asc(schema.packs.createdAt));

  return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
}

export async function listPacksBySlugs(slugs: string[]): Promise<LibraryPackSummary[]> {
  const clean = Array.from(new Set(slugs.filter(Boolean))).slice(0, 10);
  if (clean.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({
      id: schema.packs.id,
      slug: schema.packs.slug,
      title: schema.packs.title,
      subtitle: schema.packs.subtitle,
      subject: schema.packs.subject,
      difficulty: schema.packs.difficulty,
      folderId: schema.packs.folderId,
      sourceId: schema.packs.sourceId,
      status: schema.packs.status,
      progressPct: schema.packs.progressPct,
      isFlagship: schema.packs.isFlagship,
      updatedAt: schema.packs.updatedAt,
    })
    .from(schema.packs)
    .where(and(inArray(schema.packs.slug, clean), eq(schema.packs.isFlagship, false)))
    .orderBy(desc(schema.packs.updatedAt));

  return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
}

export async function listWorkspaceNav(
  userId: string | null,
  guestSlugs: string[] = [],
): Promise<WorkspaceNavData> {
  const db = getDb();
  const [flagships, guestPacks] = await Promise.all([
    listFlagshipPacks(),
    !userId && guestSlugs.length > 0 ? listPacksBySlugs(guestSlugs) : Promise.resolve([]),
  ]);

  if (!userId) {
    return { folders: [], userPacks: [], guestPacks, flagships };
  }

  const [userFolders, userPackRows] = await Promise.all([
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
        subtitle: schema.packs.subtitle,
        subject: schema.packs.subject,
        difficulty: schema.packs.difficulty,
        folderId: schema.packs.folderId,
        sourceId: schema.packs.sourceId,
        status: schema.packs.status,
        progressPct: schema.packs.progressPct,
        isFlagship: schema.packs.isFlagship,
        updatedAt: schema.packs.updatedAt,
      })
      .from(schema.packs)
      .where(and(eq(schema.packs.userId, userId), eq(schema.packs.isFlagship, false)))
      .orderBy(desc(schema.packs.updatedAt)),
  ]);

  return {
    folders: userFolders,
    userPacks: userPackRows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() })),
    guestPacks: [],
    flagships,
  };
}

export async function listLibraryData(userId: string | null, guestSlugs: string[] = []) {
  const nav = await listWorkspaceNav(userId, guestSlugs);
  if (!userId) {
    return {
      ...nav,
      sources: [] as LibrarySourceSummary[],
    };
  }
  const db = getDb();
  const sourceRows = await db
    .select({
      id: schema.sources.id,
      title: schema.sources.title,
      kind: schema.sources.kind,
      folderId: schema.sources.folderId,
      pageCount: schema.sources.pageCount,
      createdAt: schema.sources.createdAt,
    })
    .from(schema.sources)
    .where(eq(schema.sources.userId, userId))
    .orderBy(desc(schema.sources.createdAt));

  return {
    ...nav,
    sources: sourceRows.map((s) => ({ ...s, createdAt: s.createdAt.toISOString() })),
  };
}

export async function listStudioSidebar(userId: string | null, guestSlugs: string[] = []) {
  const nav = await listWorkspaceNav(userId, guestSlugs);
  return {
    folders: nav.folders,
    userPacks: nav.userPacks.length > 0 ? nav.userPacks : nav.guestPacks,
    flagships: nav.flagships,
  };
}

export interface StudyHubData {
  hasPersonalData: boolean;
  totalCards: number;
  dueCards: number;
  reviewedCards: number;
  avgMastery: number;
  dueItems: Array<
    HydratedPack["reviewItems"][number] & {
      packSlug: string;
      packTitle: string;
      packSubject: string;
    }
  >;
  weakestConcepts: Array<{
    conceptKey: string;
    conceptLabel: string;
    masteryPct: number;
    packSlug: string;
    packTitle: string;
    itemCount: number;
  }>;
  packBreakdown: Array<{
    slug: string;
    title: string;
    subject: string;
    totalCards: number;
    dueCards: number;
    avgMastery: number;
  }>;
}

export async function getStudyHubData(
  userId: string | null,
  guestSlugs: string[] = [],
): Promise<StudyHubData> {
  const nav = await listWorkspaceNav(userId, guestSlugs);
  const ownedPacks = userId ? nav.userPacks : nav.guestPacks;
  if (ownedPacks.length === 0) {
    return {
      hasPersonalData: false,
      totalCards: 0,
      dueCards: 0,
      reviewedCards: 0,
      avgMastery: 0,
      dueItems: [],
      weakestConcepts: [],
      packBreakdown: [],
    };
  }

  const hydrated = (
    await Promise.all(
      ownedPacks.slice(0, 12).map((p) => getHydratedPackBySlug(p.slug, userId, true)),
    )
  ).filter((p): p is HydratedPack => p !== null);

  const nowMs = Date.now();
  const dueItems: StudyHubData["dueItems"] = [];
  const weakestConcepts: StudyHubData["weakestConcepts"] = [];
  const packBreakdown: StudyHubData["packBreakdown"] = [];
  let totalCards = 0;
  let dueCards = 0;
  let reviewedCards = 0;

  for (const pack of hydrated) {
    let packDue = 0;
    for (const item of pack.reviewItems) {
      totalCards += 1;
      if (item.fsrs.reps > 0) reviewedCards += 1;
      const isDue = new Date(item.fsrs.dueAt).getTime() <= nowMs;
      if (isDue) {
        dueCards += 1;
        packDue += 1;
      }
      dueItems.push({
        ...item,
        packSlug: pack.slug,
        packTitle: pack.title,
        packSubject: pack.subject,
      });
    }

    const packAvg =
      pack.conceptMastery.length > 0
        ? Math.round(
            pack.conceptMastery.reduce((acc, c) => acc + c.masteryPct, 0) /
              pack.conceptMastery.length,
          )
        : 0;

    packBreakdown.push({
      slug: pack.slug,
      title: pack.title,
      subject: pack.subject,
      totalCards: pack.reviewItems.length,
      dueCards: packDue,
      avgMastery: packAvg,
    });

    for (const c of pack.conceptMastery) {
      weakestConcepts.push({
        conceptKey: c.conceptKey,
        conceptLabel: c.conceptLabel,
        masteryPct: c.masteryPct,
        packSlug: pack.slug,
        packTitle: pack.title,
        itemCount: c.totalItems,
      });
    }
  }

  weakestConcepts.sort((a, b) => a.masteryPct - b.masteryPct);
  const avgMastery =
    weakestConcepts.length > 0
      ? Math.round(
          weakestConcepts.reduce((acc, c) => acc + c.masteryPct, 0) / weakestConcepts.length,
        )
      : 0;

  return {
    hasPersonalData: totalCards > 0,
    totalCards,
    dueCards,
    reviewedCards,
    avgMastery,
    dueItems: dueItems.slice(0, 60),
    weakestConcepts: weakestConcepts.slice(0, 12),
    packBreakdown,
  };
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
  let audioBriefing: AudioBriefingData | null = null;

  for (const a of artRows) {
    if (a.kind === "study_guide") studyGuide = a.contentJson as StudyGuideData;
    else if (a.kind === "interactive_lab") interactiveLabs.push(a.contentJson as InteractiveLabData);
    else if (a.kind === "problem_set") problemSet = a.contentJson as ProblemSetData;
    else if (a.kind === "audio_briefing") audioBriefing = a.contentJson as AudioBriefingData;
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
    audioBriefing,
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

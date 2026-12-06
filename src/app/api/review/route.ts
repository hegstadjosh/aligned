import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import {
  createInitialFsrsState,
  type FsrsPhase,
  type FsrsRating,
  scheduleFsrs,
} from "@/lib/fsrs";

const reviewSchema = z.object({
  reviewItemId: z.string().uuid(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const parsed = reviewSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review rating." }, { status: 400 });
  }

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
    .where(eq(schema.reviewItems.id, parsed.data.reviewItemId))
    .limit(1);

  if (
    !row ||
    (!row.packIsFlagship && !row.packIsPublic && (!user || row.packUserId !== user.id))
  ) {
    return NextResponse.json({ error: "Review item not found." }, { status: 404 });
  }
  const item = row.item;

  const now = new Date();

  // Anonymous visitors on flagship packs run FSRS-5 locally without failing
  if (!user) {
    const next = scheduleFsrs(createInitialFsrsState(now), parsed.data.rating as FsrsRating, now);
    return NextResponse.json({
      persisted: false,
      state: {
        ...next,
        dueAt: next.dueAt.toISOString(),
        lastReviewedAt: next.lastReviewedAt?.toISOString() ?? null,
      },
    });
  }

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

  const prev = existing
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

  const next = scheduleFsrs(prev, parsed.data.rating as FsrsRating, now);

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

  return NextResponse.json({
    persisted: true,
    state: {
      ...next,
      dueAt: next.dueAt.toISOString(),
      lastReviewedAt: next.lastReviewedAt?.toISOString() ?? null,
    },
  });
}

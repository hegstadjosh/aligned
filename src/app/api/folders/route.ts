import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";

const createFolderSchema = z.object({
  name: z.string().min(1).max(80),
  parentId: z.string().uuid().nullable().optional(),
  contextNote: z.string().max(4000).optional(),
});

const updateFolderSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80).optional(),
  contextNote: z.string().max(4000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ folders: [] });
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.folders)
    .where(eq(schema.folders.userId, user.id))
    .orderBy(asc(schema.folders.sortOrder), asc(schema.folders.createdAt));
  return NextResponse.json({ folders: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const parsed = createFolderSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid folder details." }, { status: 400 });
  }

  const db = getDb();
  if (parsed.data.parentId) {
    const [parent] = await db
      .select({ id: schema.folders.id })
      .from(schema.folders)
      .where(and(eq(schema.folders.id, parsed.data.parentId), eq(schema.folders.userId, user.id)))
      .limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Parent folder not found." }, { status: 404 });
    }
  }

  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "folder";

  const [created] = await db
    .insert(schema.folders)
    .values({
      userId: user.id,
      parentId: parsed.data.parentId ?? null,
      name: parsed.data.name.trim(),
      slug,
      contextNote: parsed.data.contextNote?.trim() ?? "",
    })
    .returning();

  return NextResponse.json({ folder: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const parsed = updateFolderSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const db = getDb();
  const updates: Partial<typeof schema.folders.$inferInsert> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name.trim();
  if (parsed.data.contextNote !== undefined) updates.contextNote = parsed.data.contextNote.trim();
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Provide name or contextNote to update." }, { status: 400 });
  }

  const [updated] = await db
    .update(schema.folders)
    .set(updates)
    .where(and(eq(schema.folders.id, parsed.data.id), eq(schema.folders.userId, user.id)))
    .returning();

  if (!updated) return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  return NextResponse.json({ folder: updated });
}

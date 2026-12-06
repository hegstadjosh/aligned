import {
  boolean,
  customType,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const alignedSchema = pgSchema("aligned_v2");

const vector768 = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return "vector(768)";
  },
  toDriver(value: number[]): string {
    return `[${value.join(",")}]`;
  },
  fromDriver(value: string): number[] {
    if (!value) return [];
    return value
      .replace(/^\[|\]$/g, "")
      .split(",")
      .filter(Boolean)
      .map(Number);
  },
});

export const users = alignedSchema.table("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url"),
  passwordHash: text("password_hash"),
  tier: text("tier").notNull().default("free"), // "free" | "vip"
  packsGenerated: integer("packs_generated").notNull().default(0),
  tutorTurnsUsed: integer("tutor_turns_used").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const folders = alignedSchema.table("folders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  contextNote: text("context_note").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sources = alignedSchema.table("sources", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  kind: text("kind").notNull(), // "paste" | "pdf" | "url" | "seed"
  rawText: text("raw_text").notNull(),
  pageCount: integer("page_count").notNull().default(1),
  fileHash: text("file_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sourceChunks = alignedSchema.table("source_chunks", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: uuid("source_id")
    .notNull()
    .references(() => sources.id, { onDelete: "cascade" }),
  pageNumber: integer("page_number").notNull().default(1),
  chunkIndex: integer("chunk_index").notNull(),
  heading: text("heading").notNull().default(""),
  content: text("content").notNull(),
  embedding: vector768("embedding"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sourceFigures = alignedSchema.table("source_figures", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceId: uuid("source_id")
    .notNull()
    .references(() => sources.id, { onDelete: "cascade" }),
  pageNumber: integer("page_number").notNull().default(1),
  label: text("label").notNull(),
  caption: text("caption").notNull().default(""),
  bboxJson: jsonb("bbox_json"),
  dataUrl: text("data_url").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const packs = alignedSchema.table("packs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
  sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  subject: text("subject").notNull().default("General"),
  difficulty: text("difficulty").notNull().default("Intermediate"),
  isPublic: boolean("is_public").notNull().default(false),
  isFlagship: boolean("is_flagship").notNull().default(false),
  forkedFromId: uuid("forked_from_id"),
  status: text("status").notNull().default("ready"), // "queued" | "extracting" | "synthesizing" | "ready" | "failed"
  progressStep: text("progress_step").notNull().default("Ready"),
  progressPct: integer("progress_pct").notNull().default(100),
  summaryJson: jsonb("summary_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const artifacts = alignedSchema.table("artifacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  packId: uuid("pack_id")
    .notNull()
    .references(() => packs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // "study_guide" | "interactive_lab" | "problem_set"
  title: text("title").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  contentJson: jsonb("content_json").notNull(),
  sourceChunkIds: jsonb("source_chunk_ids").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviewItems = alignedSchema.table("review_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  packId: uuid("pack_id")
    .notNull()
    .references(() => packs.id, { onDelete: "cascade" }),
  conceptKey: text("concept_key").notNull(),
  conceptLabel: text("concept_label").notNull(),
  kind: text("kind").notNull(), // "flashcard" | "mcq" | "cloze" | "mini_problem"
  promptJson: jsonb("prompt_json").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviewStates = alignedSchema.table(
  "review_states",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reviewItemId: uuid("review_item_id")
      .notNull()
      .references(() => reviewItems.id, { onDelete: "cascade" }),
    packId: uuid("pack_id")
      .notNull()
      .references(() => packs.id, { onDelete: "cascade" }),
    conceptKey: text("concept_key").notNull(),
    phase: text("phase").notNull().default("new"), // "new" | "learning" | "review" | "relearning"
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(5),
    elapsedDays: real("elapsed_days").notNull().default(0),
    scheduledDays: real("scheduled_days").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    dueAt: timestamp("due_at", { withTimezone: true }).defaultNow().notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.reviewItemId] })],
);

export const chatThreads = alignedSchema.table("chat_threads", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  packId: uuid("pack_id").references(() => packs.id, { onDelete: "cascade" }),
  folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
  mode: text("mode").notNull().default("socratic"), // "socratic" | "direct"
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const chatMessages = alignedSchema.table("chat_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  threadId: uuid("thread_id")
    .notNull()
    .references(() => chatThreads.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" | "assistant"
  content: text("content").notNull(),
  citedChunkIds: jsonb("cited_chunk_ids").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const shareLinks = alignedSchema.table("share_links", {
  token: text("token").primaryKey(),
  packId: uuid("pack_id")
    .notNull()
    .references(() => packs.id, { onDelete: "cascade" }),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  permission: text("permission").notNull().default("fork"), // "view" | "interact" | "fork"
  viewsCount: integer("views_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const agentPairingCodes = alignedSchema.table("agent_pairing_codes", {
  code: text("code").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  agentName: text("agent_name").notNull().default("Your AI agent"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const agentTokens = alignedSchema.table("agent_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  agentName: text("agent_name").notNull(),
  deviceName: text("device_name").notNull().default("Agent"),
  tokenPrefix: text("token_prefix").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const usageLedger = alignedSchema.table("usage_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  ipHash: text("ip_hash").notNull().default("unknown"),
  bucket: text("bucket").notNull().default("public"), // "public" | "dev_seed" | "byok"
  operation: text("operation").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  costMicrodollars: integer("cost_microdollars").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const globalSpendGuard = alignedSchema.table("global_spend_guard", {
  id: integer("id").primaryKey(),
  capMicrodollars: integer("cap_microdollars").notNull().default(15_000_000),
  spentMicrodollars: integer("spent_microdollars").notNull().default(0),
  reservedMicrodollars: integer("reserved_microdollars").notNull().default(0),
  devCapMicrodollars: integer("dev_cap_microdollars").notNull().default(3_000_000),
  devSpentMicrodollars: integer("dev_spent_microdollars").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

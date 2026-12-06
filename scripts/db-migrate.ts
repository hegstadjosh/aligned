import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#") || !s.includes("=")) continue;
    const idx = s.indexOf("=");
    const k = s.slice(0, idx).trim();
    const v = s.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnv();

async function migrate() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const sql = postgres(url, {
    ssl: url.includes("localhost") ? false : "require",
    max: 1,
  });

  try {
    await sql.unsafe(`CREATE EXTENSION IF NOT EXISTS vector;`);
    await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS aligned_v2;`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS aligned_v2.users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE,
        name text NOT NULL,
        avatar_url text,
        password_hash text,
        tier text NOT NULL DEFAULT 'free',
        packs_generated integer NOT NULL DEFAULT 0,
        tutor_turns_used integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.folders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        parent_id uuid REFERENCES aligned_v2.folders(id) ON DELETE CASCADE,
        name text NOT NULL,
        slug text NOT NULL,
        context_note text NOT NULL DEFAULT '',
        sort_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_folders_user ON aligned_v2.folders(user_id);

      CREATE TABLE IF NOT EXISTS aligned_v2.sources (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        folder_id uuid REFERENCES aligned_v2.folders(id) ON DELETE SET NULL,
        title text NOT NULL,
        kind text NOT NULL,
        raw_text text NOT NULL,
        page_count integer NOT NULL DEFAULT 1,
        file_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.source_chunks (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        source_id uuid NOT NULL REFERENCES aligned_v2.sources(id) ON DELETE CASCADE,
        page_number integer NOT NULL DEFAULT 1,
        chunk_index integer NOT NULL,
        heading text NOT NULL DEFAULT '',
        content text NOT NULL,
        embedding vector(768),
        search_tsv tsvector GENERATED ALWAYS AS (
          setweight(to_tsvector('english', coalesce(heading, '')), 'A') ||
          setweight(to_tsvector('english', coalesce(content, '')), 'B')
        ) STORED,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_chunks_source ON aligned_v2.source_chunks(source_id);
      CREATE INDEX IF NOT EXISTS idx_aligned_chunks_tsv ON aligned_v2.source_chunks USING GIN (search_tsv);
      CREATE INDEX IF NOT EXISTS idx_aligned_chunks_vec ON aligned_v2.source_chunks USING hnsw (embedding vector_cosine_ops);

      CREATE TABLE IF NOT EXISTS aligned_v2.source_figures (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        source_id uuid NOT NULL REFERENCES aligned_v2.sources(id) ON DELETE CASCADE,
        page_number integer NOT NULL DEFAULT 1,
        label text NOT NULL,
        caption text NOT NULL DEFAULT '',
        bbox_json jsonb,
        data_url text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.packs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        folder_id uuid REFERENCES aligned_v2.folders(id) ON DELETE SET NULL,
        source_id uuid REFERENCES aligned_v2.sources(id) ON DELETE SET NULL,
        slug text NOT NULL UNIQUE,
        title text NOT NULL,
        subtitle text NOT NULL DEFAULT '',
        subject text NOT NULL DEFAULT 'General',
        difficulty text NOT NULL DEFAULT 'Intermediate',
        is_public boolean NOT NULL DEFAULT false,
        is_flagship boolean NOT NULL DEFAULT false,
        forked_from_id uuid,
        status text NOT NULL DEFAULT 'ready',
        progress_step text NOT NULL DEFAULT 'Ready',
        progress_pct integer NOT NULL DEFAULT 100,
        summary_json jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_packs_user ON aligned_v2.packs(user_id);
      CREATE INDEX IF NOT EXISTS idx_aligned_packs_flagship ON aligned_v2.packs(is_flagship);

      CREATE TABLE IF NOT EXISTS aligned_v2.artifacts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        pack_id uuid NOT NULL REFERENCES aligned_v2.packs(id) ON DELETE CASCADE,
        kind text NOT NULL,
        title text NOT NULL,
        order_index integer NOT NULL DEFAULT 0,
        content_json jsonb NOT NULL,
        source_chunk_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_artifacts_pack ON aligned_v2.artifacts(pack_id);

      CREATE TABLE IF NOT EXISTS aligned_v2.review_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        pack_id uuid NOT NULL REFERENCES aligned_v2.packs(id) ON DELETE CASCADE,
        concept_key text NOT NULL,
        concept_label text NOT NULL,
        kind text NOT NULL,
        prompt_json jsonb NOT NULL,
        order_index integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_review_items_pack ON aligned_v2.review_items(pack_id);

      CREATE TABLE IF NOT EXISTS aligned_v2.review_states (
        user_id uuid NOT NULL REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        review_item_id uuid NOT NULL REFERENCES aligned_v2.review_items(id) ON DELETE CASCADE,
        pack_id uuid NOT NULL REFERENCES aligned_v2.packs(id) ON DELETE CASCADE,
        concept_key text NOT NULL,
        phase text NOT NULL DEFAULT 'new',
        stability real NOT NULL DEFAULT 0,
        difficulty real NOT NULL DEFAULT 5,
        elapsed_days real NOT NULL DEFAULT 0,
        scheduled_days real NOT NULL DEFAULT 0,
        reps integer NOT NULL DEFAULT 0,
        lapses integer NOT NULL DEFAULT 0,
        due_at timestamptz NOT NULL DEFAULT now(),
        last_reviewed_at timestamptz,
        PRIMARY KEY (user_id, review_item_id)
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_review_states_due ON aligned_v2.review_states(user_id, due_at);

      CREATE TABLE IF NOT EXISTS aligned_v2.chat_threads (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        pack_id uuid REFERENCES aligned_v2.packs(id) ON DELETE CASCADE,
        folder_id uuid REFERENCES aligned_v2.folders(id) ON DELETE SET NULL,
        mode text NOT NULL DEFAULT 'socratic',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.chat_messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        thread_id uuid NOT NULL REFERENCES aligned_v2.chat_threads(id) ON DELETE CASCADE,
        role text NOT NULL,
        content text NOT NULL,
        cited_chunk_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.share_links (
        token text PRIMARY KEY,
        pack_id uuid NOT NULL REFERENCES aligned_v2.packs(id) ON DELETE CASCADE,
        created_by_id uuid REFERENCES aligned_v2.users(id) ON DELETE SET NULL,
        permission text NOT NULL DEFAULT 'fork',
        views_count integer NOT NULL DEFAULT 0,
        expires_at timestamptz,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.agent_pairing_codes (
        code text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        agent_name text NOT NULL DEFAULT 'Your AI agent',
        expires_at timestamptz NOT NULL,
        claimed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.agent_tokens (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES aligned_v2.users(id) ON DELETE CASCADE,
        agent_name text NOT NULL,
        device_name text NOT NULL DEFAULT 'Agent',
        token_prefix text NOT NULL,
        token_hash text NOT NULL UNIQUE,
        last_used_at timestamptz,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS aligned_v2.usage_ledger (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES aligned_v2.users(id) ON DELETE SET NULL,
        ip_hash text NOT NULL DEFAULT 'unknown',
        bucket text NOT NULL DEFAULT 'public',
        operation text NOT NULL,
        model text NOT NULL,
        input_tokens integer NOT NULL DEFAULT 0,
        output_tokens integer NOT NULL DEFAULT 0,
        cost_microdollars integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_aligned_usage_ip_time ON aligned_v2.usage_ledger(ip_hash, created_at);

      CREATE TABLE IF NOT EXISTS aligned_v2.global_spend_guard (
        id integer PRIMARY KEY,
        cap_microdollars integer NOT NULL DEFAULT 15000000,
        spent_microdollars integer NOT NULL DEFAULT 0,
        reserved_microdollars integer NOT NULL DEFAULT 0,
        dev_cap_microdollars integer NOT NULL DEFAULT 3000000,
        dev_spent_microdollars integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      INSERT INTO aligned_v2.global_spend_guard (id, cap_microdollars, spent_microdollars, reserved_microdollars, dev_cap_microdollars, dev_spent_microdollars)
      VALUES (1, 15000000, 0, 0, 3000000, 0)
      ON CONFLICT (id) DO NOTHING;
    `);

    const tables = await sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'aligned_v2'
      ORDER BY table_name
    `;
    console.log("aligned_v2 migration complete. Tables:", tables.map((r) => r.table_name).join(", "));
  } finally {
    await sql.end();
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});

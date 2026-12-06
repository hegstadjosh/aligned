import "server-only";
import { createHash } from "node:crypto";
import { embed, embedMany } from "ai";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import {
  type ByokCredentials,
  getEmbeddingModel,
} from "@/server/ai/gateway";

export interface SourcePageInput {
  pageNumber: number;
  text: string;
}

export interface ChunkRecord {
  pageNumber: number;
  chunkIndex: number;
  heading: string;
  content: string;
}

export function chunkPages(pages: SourcePageInput[], maxChars = 2400): ChunkRecord[] {
  const out: ChunkRecord[] = [];
  let idx = 0;

  for (const page of pages) {
    const clean = page.text.replace(/\r\n/g, "\n").trim();
    if (!clean) continue;

    const paragraphs = clean
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let currentHeading = `Page ${page.pageNumber}`;
    let buffer = "";

    const flush = () => {
      const content = buffer.trim();
      if (content.length >= 20) {
        out.push({
          pageNumber: page.pageNumber,
          chunkIndex: idx++,
          heading: currentHeading,
          content,
        });
      }
      buffer = "";
    };

    for (const para of paragraphs) {
      const firstLine = para.split("\n")[0]?.trim() ?? "";
      if (
        firstLine.length > 3 &&
        firstLine.length < 95 &&
        (/^#{1,4}\s+/.test(firstLine) ||
          /^(chapter|section|unit|part|lecture|\d+\.\d*)\b/i.test(firstLine))
      ) {
        if (buffer.length > 300) flush();
        currentHeading = firstLine.replace(/^#{1,4}\s+/, "");
      }

      if (buffer.length + para.length + 2 > maxChars && buffer.length > 0) {
        flush();
      }

      if (para.length > maxChars) {
        const sentences = para.split(/(?<=[.!?])\s+/);
        for (const s of sentences) {
          if (buffer.length + s.length + 1 > maxChars && buffer.length > 0) {
            flush();
          }
          buffer = buffer ? `${buffer} ${s}` : s;
        }
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }
    flush();
  }

  return out;
}

export function hashSourceText(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function normalizeEmbedding768(vec: number[]): number[] | null {
  if (vec.length === 768) return vec;
  if (vec.length > 768) {
    const sliced = vec.slice(0, 768);
    let normSq = 0;
    for (const v of sliced) normSq += v * v;
    const norm = Math.sqrt(normSq) || 1;
    return sliced.map((v) => v / norm);
  }
  return null;
}

export async function embedChunksBatch(
  chunks: ChunkRecord[],
  byok: ByokCredentials | null,
): Promise<(number[] | null)[]> {
  const model = getEmbeddingModel(byok);
  if (!model || chunks.length === 0) return chunks.map(() => null);

  const embeddings: (number[] | null)[] = [];
  const batchSize = 32;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const slice = chunks.slice(i, i + batchSize);
    try {
      const res = await embedMany({
        model,
        values: slice.map((c) => `${c.heading}\n${c.content}`.slice(0, 6000)),
        providerOptions: {
          google: { outputDimensionality: 768 },
        },
      });
      for (const vec of res.embeddings) {
        embeddings.push(normalizeEmbedding768(vec));
      }
    } catch {
      for (let j = 0; j < slice.length; j++) embeddings.push(null);
    }
  }
  return embeddings;
}

export interface RetrievedChunk {
  id: string;
  pageNumber: number;
  chunkIndex: number;
  heading: string;
  content: string;
  score: number;
}

export interface CrossSourceChunk extends RetrievedChunk {
  sourceId: string;
  sourceTitle: string;
}

/**
 * Hybrid retrieval combining pgvector cosine similarity + Postgres tsvector BM25
 * + heading/literal boost so queries like "Lecture 3" or "Table 2" never miss.
 */
export async function hybridSearchChunks(params: {
  sourceId: string;
  query: string;
  limit?: number;
  byok?: ByokCredentials | null;
}): Promise<RetrievedChunk[]> {
  const db = getDb();
  const limit = Math.min(12, Math.max(1, params.limit ?? 6));
  const queryText = params.query.trim();
  if (!queryText) {
    const rows = await db
      .select({
        id: schema.sourceChunks.id,
        pageNumber: schema.sourceChunks.pageNumber,
        chunkIndex: schema.sourceChunks.chunkIndex,
        heading: schema.sourceChunks.heading,
        content: schema.sourceChunks.content,
      })
      .from(schema.sourceChunks)
      .where(eq(schema.sourceChunks.sourceId, params.sourceId))
      .limit(limit);
    return rows.map((r) => ({ ...r, score: 1 }));
  }

  let queryVector: number[] | null = null;
  const embModel = getEmbeddingModel(params.byok ?? null);
  if (embModel) {
    try {
      const { embedding } = await embed({
        model: embModel,
        value: queryText.slice(0, 2000),
        providerOptions: {
          google: { outputDimensionality: 768 },
        },
      });
      queryVector = normalizeEmbedding768(embedding);
    } catch {
      queryVector = null;
    }
  }

  if (queryVector) {
    const vecLiteral = `[${queryVector.join(",")}]`;
    const rows = await db.execute<{
      id: string;
      page_number: number;
      chunk_index: number;
      heading: string;
      content: string;
      score: number;
    }>(sql`
      SELECT
        id,
        page_number,
        chunk_index,
        heading,
        content,
        (
          COALESCE(CASE WHEN embedding IS NOT NULL THEN 1 - (embedding <=> ${vecLiteral}::vector) ELSE 0 END, 0) * 0.65
          + COALESCE(ts_rank_cd(search_tsv, plainto_tsquery('english', ${queryText})), 0) * 0.35
          + CASE WHEN lower(heading) LIKE '%' || lower(${queryText.slice(0, 60)}) || '%' THEN 0.25 ELSE 0 END
        )::float AS score
      FROM aligned_v2.source_chunks
      WHERE source_id = ${params.sourceId}::uuid
      ORDER BY score DESC, chunk_index ASC
      LIMIT ${limit}
    `);
    return rows.map((r) => ({
      id: r.id,
      pageNumber: Number(r.page_number),
      chunkIndex: Number(r.chunk_index),
      heading: r.heading,
      content: r.content,
      score: Number(r.score),
    }));
  }

  const rows = await db.execute<{
    id: string;
    page_number: number;
    chunk_index: number;
    heading: string;
    content: string;
    score: number;
  }>(sql`
    SELECT
      id,
      page_number,
      chunk_index,
      heading,
      content,
      (
        COALESCE(ts_rank_cd(search_tsv, plainto_tsquery('english', ${queryText})), 0)
        + CASE WHEN lower(heading) LIKE '%' || lower(${queryText.slice(0, 60)}) || '%' THEN 0.4 ELSE 0 END
      )::float AS score
    FROM aligned_v2.source_chunks
    WHERE source_id = ${params.sourceId}::uuid
    ORDER BY score DESC, chunk_index ASC
    LIMIT ${limit}
  `);
  return rows.map((r) => ({
    id: r.id,
    pageNumber: Number(r.page_number),
    chunkIndex: Number(r.chunk_index),
    heading: r.heading,
    content: r.content,
    score: Number(r.score),
  }));
}

/**
 * Multi-document hybrid search across a caller-authorized list of source IDs.
 */
export async function hybridSearchAcrossSources(params: {
  sourceIds: string[];
  query: string;
  limit?: number;
  byok?: ByokCredentials | null;
}): Promise<CrossSourceChunk[]> {
  const uniqueIds = Array.from(new Set(params.sourceIds.filter(Boolean))).slice(0, 40);
  if (uniqueIds.length === 0) return [];
  const db = getDb();
  const limit = Math.min(18, Math.max(1, params.limit ?? 8));
  const queryText = params.query.trim();
  const idArrayLiteral = `{${uniqueIds.join(",")}}`;

  if (!queryText) {
    const rows = await db.execute<{
      id: string;
      source_id: string;
      source_title: string;
      page_number: number;
      chunk_index: number;
      heading: string;
      content: string;
    }>(sql`
      SELECT
        sc.id,
        sc.source_id,
        s.title AS source_title,
        sc.page_number,
        sc.chunk_index,
        sc.heading,
        sc.content
      FROM aligned_v2.source_chunks sc
      JOIN aligned_v2.sources s ON s.id = sc.source_id
      WHERE sc.source_id = ANY(${idArrayLiteral}::uuid[])
      ORDER BY s.created_at DESC, sc.chunk_index ASC
      LIMIT ${limit}
    `);
    return rows.map((r) => ({
      id: r.id,
      sourceId: r.source_id,
      sourceTitle: r.source_title,
      pageNumber: Number(r.page_number),
      chunkIndex: Number(r.chunk_index),
      heading: r.heading,
      content: r.content,
      score: 1,
    }));
  }

  let queryVector: number[] | null = null;
  const embModel = getEmbeddingModel(params.byok ?? null);
  if (embModel) {
    try {
      const { embedding } = await embed({
        model: embModel,
        value: queryText.slice(0, 2000),
        providerOptions: {
          google: { outputDimensionality: 768 },
        },
      });
      queryVector = normalizeEmbedding768(embedding);
    } catch {
      queryVector = null;
    }
  }

  if (queryVector) {
    const vecLiteral = `[${queryVector.join(",")}]`;
    const rows = await db.execute<{
      id: string;
      source_id: string;
      source_title: string;
      page_number: number;
      chunk_index: number;
      heading: string;
      content: string;
      score: number;
    }>(sql`
      SELECT
        sc.id,
        sc.source_id,
        s.title AS source_title,
        sc.page_number,
        sc.chunk_index,
        sc.heading,
        sc.content,
        (
          COALESCE(CASE WHEN sc.embedding IS NOT NULL THEN 1 - (sc.embedding <=> ${vecLiteral}::vector) ELSE 0 END, 0) * 0.65
          + COALESCE(ts_rank_cd(sc.search_tsv, plainto_tsquery('english', ${queryText})), 0) * 0.35
          + CASE WHEN lower(sc.heading) LIKE '%' || lower(${queryText.slice(0, 60)}) || '%' THEN 0.25 ELSE 0 END
        )::float AS score
      FROM aligned_v2.source_chunks sc
      JOIN aligned_v2.sources s ON s.id = sc.source_id
      WHERE sc.source_id = ANY(${idArrayLiteral}::uuid[])
      ORDER BY score DESC, sc.chunk_index ASC
      LIMIT ${limit}
    `);
    return rows.map((r) => ({
      id: r.id,
      sourceId: r.source_id,
      sourceTitle: r.source_title,
      pageNumber: Number(r.page_number),
      chunkIndex: Number(r.chunk_index),
      heading: r.heading,
      content: r.content,
      score: Number(r.score),
    }));
  }

  const rows = await db.execute<{
    id: string;
    source_id: string;
    source_title: string;
    page_number: number;
    chunk_index: number;
    heading: string;
    content: string;
    score: number;
  }>(sql`
    SELECT
      sc.id,
      sc.source_id,
      s.title AS source_title,
      sc.page_number,
      sc.chunk_index,
      sc.heading,
      sc.content,
      (
        COALESCE(ts_rank_cd(sc.search_tsv, plainto_tsquery('english', ${queryText})), 0)
        + CASE WHEN lower(sc.heading) LIKE '%' || lower(${queryText.slice(0, 60)}) || '%' THEN 0.4 ELSE 0 END
        + CASE WHEN lower(sc.content) LIKE '%' || lower(${queryText.slice(0, 60)}) || '%' THEN 0.2 ELSE 0 END
      )::float AS score
    FROM aligned_v2.source_chunks sc
    JOIN aligned_v2.sources s ON s.id = sc.source_id
    WHERE sc.source_id = ANY(${idArrayLiteral}::uuid[])
    ORDER BY score DESC, sc.chunk_index ASC
    LIMIT ${limit}
  `);
  return rows.map((r) => ({
    id: r.id,
    sourceId: r.source_id,
    sourceTitle: r.source_title,
    pageNumber: Number(r.page_number),
    chunkIndex: Number(r.chunk_index),
    heading: r.heading,
    content: r.content,
    score: Number(r.score),
  }));
}

/**
 * Resolves inherited folder context notes from root down to the active folder,
 * enforcing strict userId ownership on every hop (fixes April 28 P0 folder leak).
 */
export async function resolveFolderContextChain(
  userId: string,
  folderId: string | null | undefined,
): Promise<Array<{ id: string; name: string; contextNote: string }>> {
  if (!folderId) return [];
  const db = getDb();
  const chain: Array<{ id: string; name: string; contextNote: string }> = [];
  const seen = new Set<string>();
  let cursor: string | null = folderId;

  for (let depth = 0; depth < 8 && cursor; depth++) {
    if (seen.has(cursor)) break;
    seen.add(cursor);

    const [row] = await db
      .select({
        id: schema.folders.id,
        parentId: schema.folders.parentId,
        name: schema.folders.name,
        contextNote: schema.folders.contextNote,
      })
      .from(schema.folders)
      .where(and(eq(schema.folders.id, cursor), eq(schema.folders.userId, userId)))
      .limit(1);

    if (!row) break;
    chain.unshift({ id: row.id, name: row.name, contextNote: row.contextNote });
    cursor = row.parentId;
  }

  return chain;
}

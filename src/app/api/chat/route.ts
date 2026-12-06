import { streamText } from "ai";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import {
  enforceAndReserveSpend,
  extractByokFromRequest,
  getChatModel,
  googleThinkingOptions,
  hashClientIp,
  settleSpend,
  SpendGuardError,
} from "@/server/ai/gateway";
import {
  hybridSearchAcrossSources,
  hybridSearchChunks,
  resolveFolderContextChain,
} from "@/server/ai/ingest";
import { getHydratedPackBySlug } from "@/server/packs";

export const maxDuration = 60;

const chatRequestSchema = z.object({
  packSlug: z.string().min(1).optional(),
  folderId: z.string().uuid().optional(),
  sourceIds: z.array(z.string().uuid()).max(20).optional(),
  scope: z.enum(["pack", "folder", "sources", "library"]).default("pack"),
  mode: z.enum(["socratic", "direct", "quiz"]).default("direct"),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(6000),
      }),
    )
    .min(1)
    .max(24),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = chatRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: "Invalid chat message." }, { status: 400 });
  }

  let reservation;
  try {
    reservation = await enforceAndReserveSpend({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      kind: "turn",
      operation: "study_chat",
      estimatedMicrodollars: 8_000,
      byok,
    });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return Response.json({ error: err.message, code: err.code }, { status: err.status });
    }
    throw err;
  }

  let modelName = reservation.modelName;

  try {
    const db = getDb();
    const latestUserMsg =
      [...parsed.data.messages].reverse().find((m) => m.role === "user")?.content ?? "";

    let scopeLabel = "your study library";
    let folderIdForMemory: string | null = parsed.data.folderId ?? null;
    let citedMeta: Array<{
      chunkIndex: number;
      pageNumber: number;
      heading: string;
      sourceTitle: string;
      snippet: string;
    }> = [];
    let contextBlock = "";

    if (parsed.data.packSlug) {
      const pack = await getHydratedPackBySlug(parsed.data.packSlug, user?.id ?? null, true);
      if (!pack) {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, modelName, succeeded: false });
        return Response.json({ error: "Study kit not found." }, { status: 404 });
      }
      scopeLabel = `"${pack.title}" (${pack.subject})`;
      folderIdForMemory = pack.folderId;

      const chunks = pack.sourceId
        ? await hybridSearchChunks({
            sourceId: pack.sourceId,
            query: latestUserMsg,
            limit: 6,
            byok,
          })
        : [];

      citedMeta = chunks.map((c) => ({
        chunkIndex: c.chunkIndex,
        pageNumber: c.pageNumber,
        heading: c.heading,
        sourceTitle: pack.title,
        snippet: c.content.slice(0, 340),
      }));

      contextBlock = chunks
        .map(
          (c) =>
            `[cite:${c.chunkIndex} | Page ${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1400)}`,
        )
        .join("\n\n");
    } else {
      const authorizedSourceIds: string[] = [];

      if (parsed.data.scope === "folder" && parsed.data.folderId && user) {
        const [folder] = await db
          .select({ id: schema.folders.id, name: schema.folders.name })
          .from(schema.folders)
          .where(and(eq(schema.folders.id, parsed.data.folderId), eq(schema.folders.userId, user.id)))
          .limit(1);
        if (folder) {
          scopeLabel = `folder "${folder.name}"`;
          const sRows = await db
            .select({ id: schema.sources.id })
            .from(schema.sources)
            .where(and(eq(schema.sources.userId, user.id), eq(schema.sources.folderId, folder.id)));
          authorizedSourceIds.push(...sRows.map((s) => s.id));
        }
      } else if (parsed.data.sourceIds?.length && user) {
        const sRows = await db
          .select({ id: schema.sources.id })
          .from(schema.sources)
          .where(
            and(eq(schema.sources.userId, user.id), inArray(schema.sources.id, parsed.data.sourceIds)),
          );
        authorizedSourceIds.push(...sRows.map((s) => s.id));
        scopeLabel = `${sRows.length} selected documents`;
      } else if (user) {
        const sRows = await db
          .select({ id: schema.sources.id })
          .from(schema.sources)
          .where(eq(schema.sources.userId, user.id));
        authorizedSourceIds.push(...sRows.map((s) => s.id));
      } else if (guestSlugs.length > 0) {
        const gPacks = await db
          .select({ sourceId: schema.packs.sourceId })
          .from(schema.packs)
          .where(inArray(schema.packs.slug, guestSlugs));
        for (const p of gPacks) {
          if (p.sourceId) authorizedSourceIds.push(p.sourceId);
        }
      }

      if (authorizedSourceIds.length === 0) {
        const flagships = await db
          .select({ sourceId: schema.packs.sourceId })
          .from(schema.packs)
          .where(and(eq(schema.packs.isFlagship, true), eq(schema.packs.status, "ready")));
        for (const p of flagships) {
          if (p.sourceId) authorizedSourceIds.push(p.sourceId);
        }
        scopeLabel = "public example study kits";
      }

      const chunks = await hybridSearchAcrossSources({
        sourceIds: authorizedSourceIds,
        query: latestUserMsg,
        limit: 7,
        byok,
      });

      citedMeta = chunks.map((c, idx) => ({
        chunkIndex: idx,
        pageNumber: c.pageNumber,
        heading: c.heading,
        sourceTitle: c.sourceTitle,
        snippet: c.content.slice(0, 340),
      }));

      contextBlock = chunks
        .map(
          (c, idx) =>
            `[cite:${idx} | Source: ${c.sourceTitle} | Page ${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1300)}`,
        )
        .join("\n\n");
    }

    const folderChain =
      user && folderIdForMemory ? await resolveFolderContextChain(user.id, folderIdForMemory) : [];
    const folderMemory = folderChain
      .filter((f) => f.contextNote.trim())
      .map((f) => `[Folder: ${f.name}] ${f.contextNote}`)
      .join("\n");

    const modeDirective =
      parsed.data.mode === "socratic"
        ? "SOCRATIC HINT MODE: Guide the learner step by step without giving away the full answer prematurely. Give one crisp intuitive nudge grounded in the reading, then ask ONE focused question so they think through the next step."
        : parsed.data.mode === "quiz"
          ? "ORAL EXAMINER / QUIZ MODE: Test the learner's mastery actively. If they just answered your previous question, grade their reasoning concisely with exact [cite:N] evidence, then ask ONE sharper follow-up question from the reading. If starting fresh, ask a tough conceptual or application question immediately."
          : "CITED Q&A MODE: Give a clear, thorough, direct answer grounded strictly in the retrieved passages, citing them inline as [cite:N]. When multiple sources appear, synthesize and contrast them clearly.";

    const systemPrompt = `You are AlignEd, a grounded AI study partner for ${scopeLabel}.
${modeDirective}
Rules:
- Never use em-dashes or en-dashes. Use colons, commas, periods, or parentheses.
- Cite retrieved source passages inline as [cite:N] matching the chunk index numbers provided below.
- Use LaTeX ($...$ / $$...$$) only when the topic involves math or scientific notation.
- Keep responses sharp, well-structured, and completely free of filler.

${folderMemory ? `COURSE / FOLDER CONTEXT:\n${folderMemory}\n\n` : ""}
RETRIEVED SOURCE PASSAGES:
${contextBlock || "No indexed passages found yet; help the learner clearly and note what source material would help."}`;

    const resolved = getChatModel(byok);
    modelName = resolved.modelName;

    const result = streamText({
      model: resolved.model,
      system: systemPrompt,
      messages: parsed.data.messages,
      temperature: 0.35,
      providerOptions: googleThinkingOptions(byok, "low"),
      onError: async () => {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, modelName, succeeded: false });
      },
      onAbort: async () => {
        await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, modelName, succeeded: false });
      },
      onFinish: async ({ usage }) => {
        await settleSpend(reservation, {
          inputTokens: usage?.inputTokens ?? 0,
          outputTokens: usage?.outputTokens ?? 0,
          modelName,
          succeeded: true,
        });
      },
    });

    return result.toTextStreamResponse({
      headers: {
        "x-aligned-cited-chunks": encodeURIComponent(JSON.stringify(citedMeta)),
      },
    });
  } catch (err) {
    await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, modelName, succeeded: false });
    console.error("Study chat error:", err);
    return Response.json({ error: "Chat stream failed. Please try again." }, { status: 500 });
  }
}

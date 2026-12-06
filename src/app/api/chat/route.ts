import { streamText } from "ai";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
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
import { hybridSearchChunks, resolveFolderContextChain } from "@/server/ai/ingest";
import { getHydratedPackBySlug } from "@/server/packs";

export const maxDuration = 120;

const chatRequestSchema = z.object({
  packSlug: z.string().min(1),
  mode: z.enum(["socratic", "direct"]).default("socratic"),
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
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = chatRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: "Invalid tutor message." }, { status: 400 });
  }

  const pack = await getHydratedPackBySlug(parsed.data.packSlug, user?.id ?? null);
  if (!pack) {
    return Response.json({ error: "Study pack not found." }, { status: 404 });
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
      operation: "socratic_tutor",
      estimatedMicrodollars: 8_000,
      byok,
    });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return Response.json({ error: err.message, code: err.code }, { status: err.status });
    }
    throw err;
  }

  const latestUserMsg =
    [...parsed.data.messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const chunks = pack.sourceId
    ? await hybridSearchChunks({
        sourceId: pack.sourceId,
        query: latestUserMsg,
        limit: 5,
        byok,
      })
    : [];

  // Strict owner-scoped inherited folder context chain (fixes April 28 P0 leak)
  const folderChain =
    user && pack.folderId ? await resolveFolderContextChain(user.id, pack.folderId) : [];
  const folderMemory = folderChain
    .filter((f) => f.contextNote.trim())
    .map((f) => `[Folder: ${f.name}] ${f.contextNote}`)
    .join("\n");

  const contextBlock = chunks
    .map(
      (c) =>
        `[cite:${c.chunkIndex} | Page ${c.pageNumber} | ${c.heading}]\n${c.content.slice(0, 1400)}`,
    )
    .join("\n\n");

  const modeDirective =
    parsed.data.mode === "socratic"
      ? "SOCRATIC LEAD-AND-REVEAL MODE: Guide the student step by step. Give a concise intuitive nudge or point to the governing principle, then ask ONE crisp diagnostic question so they reason through the next step before you reveal the final answer."
      : "DIRECT EXPLANATION MODE: Give a clear, rigorous, concise explanation with explicit math ($...$ / $$...$$) and exact citations to the source passages.";

  const systemPrompt = `You are AlignEd's grounded study tutor for "${pack.title}" (${pack.subject}).
${modeDirective}
Rules:
- Never use em-dashes or en-dashes.
- Ground claims in the retrieved source passages and cite them inline as [cite:N] when relevant.
- Keep responses tight, structured, and free of filler.

${folderMemory ? `INHERITED COURSE CONTEXT:\n${folderMemory}\n\n` : ""}
RETRIEVED SOURCE PASSAGES:
${contextBlock || "No source passages attached; use the pack title and standard disciplinary rigor."}`;

  const { model, modelName } = getChatModel(byok);
  let settled = false;
  const settleOnce = async (usage: { inputTokens: number; outputTokens: number; succeeded: boolean }) => {
    if (settled) return;
    settled = true;
    await settleSpend(reservation, { ...usage, modelName });
  };

  try {
    const result = streamText({
      model,
      system: systemPrompt,
      messages: parsed.data.messages,
      temperature: 0.35,
      providerOptions: googleThinkingOptions(byok, "low"),
      onError: async () => {
        await settleOnce({ inputTokens: 0, outputTokens: 0, succeeded: false });
      },
      onFinish: async ({ usage }) => {
        await settleOnce({
          inputTokens: usage?.inputTokens ?? 0,
          outputTokens: usage?.outputTokens ?? 0,
          succeeded: true,
        });
        if (user && reservation.bucket === "public") {
          const db = getDb();
          await db
            .update(schema.users)
            .set({ tutorTurnsUsed: sql`${schema.users.tutorTurnsUsed} + 1` })
            .where(eq(schema.users.id, user.id));
        }
      },
    });

    return result.toTextStreamResponse({
      headers: {
        "x-aligned-cited-chunks": JSON.stringify(
          chunks.map((c) => ({ chunkIndex: c.chunkIndex, pageNumber: c.pageNumber, heading: c.heading })),
        ),
      },
    });
  } catch (err) {
    await settleOnce({ inputTokens: 0, outputTokens: 0, succeeded: false });
    return Response.json(
      { error: err instanceof Error ? err.message : "Tutor stream failed." },
      { status: 500 },
    );
  }
}

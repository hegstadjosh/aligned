import { streamText } from "ai";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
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

  let modelName = reservation.modelName;

  try {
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

    // Strict owner-scoped inherited folder context chain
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
        "x-aligned-cited-chunks": JSON.stringify(
          chunks.map((c) => ({ chunkIndex: c.chunkIndex, pageNumber: c.pageNumber, heading: c.heading })),
        ),
      },
    });
  } catch (err) {
    await settleSpend(reservation, { inputTokens: 0, outputTokens: 0, modelName, succeeded: false });
    console.error("Socratic tutor error:", err);
    return Response.json({ error: "Tutor stream failed. Please try again." }, { status: 500 });
  }
}

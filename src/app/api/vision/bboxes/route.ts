import { NextResponse } from "next/server";
import { generateObject } from "ai";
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

const bboxRequestSchema = z.object({
  pages: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1),
        jpegDataUrl: z.string().max(450_000),
      }),
    )
    .min(1)
    .max(4),
});

const bboxResponseSchema = z.object({
  figures: z.array(
    z.object({
      pageNumber: z.number().int().min(1),
      label: z.string(),
      caption: z.string(),
      // Normalized 0..1000 coordinates [ymin, xmin, ymax, xmax]
      ymin: z.number().min(0).max(1000),
      xmin: z.number().min(0).max(1000),
      ymax: z.number().min(0).max(1000),
      xmax: z.number().min(0).max(1000),
    }),
  ),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const byok = extractByokFromRequest(req);
  const ipHash = hashClientIp(req);

  const parsed = bboxRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide 1 to 4 rendered PDF page thumbnails." }, { status: 400 });
  }

  let reservation;
  try {
    reservation = await enforceAndReserveSpend({
      userId: user?.id ?? null,
      tier: user?.tier ?? "free",
      packsGenerated: user?.packsGenerated ?? 0,
      tutorTurnsUsed: user?.tutorTurnsUsed ?? 0,
      ipHash,
      kind: "vision",
      operation: "vision_figure_bboxes",
      estimatedMicrodollars: 6_000,
      byok,
    });
  } catch (err) {
    if (err instanceof SpendGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    throw err;
  }

  const { model, modelName } = getChatModel(byok);
  let inputTokens = 0;
  let outputTokens = 0;
  let succeeded = false;

  try {
    const content: Array<
      { type: "text"; text: string } | { type: "image"; image: string }
    > = [
      {
        type: "text",
        text: `Inspect these academic PDF page images and locate any diagrams, charts, graphs, payoff tables, or visual figures worth cropping into a study guide.
Return normalized 0..1000 bounding boxes [ymin, xmin, ymax, xmax] with concise labels and captions. Skip plain text paragraphs and headers.
Pages provided: ${parsed.data.pages.map((p) => p.pageNumber).join(", ")}.`,
      },
    ];

    for (const p of parsed.data.pages) {
      content.push({ type: "text", text: `Page ${p.pageNumber}:` });
      content.push({ type: "image", image: p.jpegDataUrl });
    }

    const res = await generateObject({
      model,
      schema: bboxResponseSchema,
      messages: [{ role: "user", content }],
      temperature: 0.1,
      providerOptions: googleThinkingOptions(byok, "low"),
    });
    inputTokens = res.usage?.inputTokens ?? 0;
    outputTokens = res.usage?.outputTokens ?? 0;
    succeeded = true;

    return NextResponse.json({ figures: res.object.figures });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Vision extraction failed." },
      { status: 500 },
    );
  } finally {
    await settleSpend(reservation, { inputTokens, outputTokens, modelName, succeeded });
  }
}

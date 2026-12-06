import { NextResponse } from "next/server";
import { z } from "zod";
import { claimPairingCode } from "@/server/agents";

const claimSchema = z.object({
  code: z.string().min(6).max(16),
  deviceName: z.string().max(80).optional(),
  agentName: z.string().max(60).optional(),
});

export async function POST(req: Request) {
  const parsed = claimSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide an 8-character pairing code." }, { status: 400 });
  }

  const claimed = await claimPairingCode(
    parsed.data.code,
    parsed.data.deviceName || "CLI / Desktop Agent",
    parsed.data.agentName,
  );

  if (!claimed) {
    return NextResponse.json(
      { error: "Pairing code is invalid, expired, or already claimed." },
      { status: 400 },
    );
  }

  const origin = new URL(req.url).origin;
  return NextResponse.json({
    token: claimed.token,
    agent: claimed.agent,
    mcpUrl: `${origin}/api/mcp/mcp`,
    note: "Save this token now. AlignEd stores only its SHA-256 hash and will never show it again.",
  });
}

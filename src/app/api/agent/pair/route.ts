import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { issuePairingCode, listUserAgents, revokeUserAgent } from "@/server/agents";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const agents = await listUserAgents(user.id);
  return NextResponse.json({ agents });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { agentName?: string };
  const pairing = await issuePairingCode(user.id, body.agentName || "Your AI agent");
  return NextResponse.json({ pairing });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid agent token id." }, { status: 400 });
  }
  const ok = await revokeUserAgent(user.id, id);
  return NextResponse.json({ ok });
}

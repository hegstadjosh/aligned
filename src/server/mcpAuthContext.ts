import { AsyncLocalStorage } from "node:async_hooks";
import { resolveAgentFromRequest } from "@/server/agents";
import { hashClientIp } from "@/server/ai/gateway";
import type { McpCtx } from "@/server/mcpTools";

export const mcpStorage = new AsyncLocalStorage<McpCtx>();

export function getMcpCtx(): McpCtx {
  const ctx = mcpStorage.getStore();
  if (!ctx) throw new Error("Unauthenticated MCP request");
  return ctx;
}

export async function runWithMcpAuth(
  req: Request,
  resolver = resolveAgentFromRequest,
  delegate: (r: Request) => Promise<Response>,
): Promise<Response> {
  const resolved = await resolver(req);
  if (!resolved) {
    return Response.json(
      {
        error:
          "Connect this agent first: open Connect AI in AlignEd to get an 8-character pairing code and claim it at POST /api/agent/claim.",
      },
      { status: 401 },
    );
  }
  const ctx: McpCtx = {
    user: resolved.user,
    agentName: resolved.agentName,
    origin: new URL(req.url).origin,
    ipHash: hashClientIp(req),
  };
  return mcpStorage.run(ctx, () => delegate(req));
}

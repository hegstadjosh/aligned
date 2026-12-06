import { AsyncLocalStorage } from "node:async_hooks";
import { createMcpHandler } from "mcp-handler";
import { resolveAgentFromRequest } from "@/server/agents";
import { hashClientIp } from "@/server/ai/gateway";
import { registerAlignedMcpTools, type McpCtx } from "@/server/mcpTools";

// Strict per-request AsyncLocalStorage isolation (zero mutable global user state).
const mcpStorage = new AsyncLocalStorage<McpCtx>();

function getMcpCtx(): McpCtx {
  const ctx = mcpStorage.getStore();
  if (!ctx) throw new Error("Unauthenticated MCP request");
  return ctx;
}

const handler = createMcpHandler(
  (server) => registerAlignedMcpTools(server, getMcpCtx),
  { capabilities: { logging: {} } },
  { basePath: "/api/mcp", maxDuration: 60, verboseLogs: false },
);

export async function runWithMcpAuth(
  req: Request,
  resolver = resolveAgentFromRequest,
  delegate: (r: Request) => Promise<Response> = handler,
): Promise<Response> {
  const resolved = await resolver(req);
  if (!resolved) {
    return Response.json(
      {
        error: "Connect this agent first: open Connect AI in AlignEd to get an 8-character pairing code and claim it at POST /api/agent/claim.",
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

async function routeHandler(req: Request) {
  return runWithMcpAuth(req);
}

export { routeHandler as GET, routeHandler as POST, routeHandler as DELETE };
export const maxDuration = 60;

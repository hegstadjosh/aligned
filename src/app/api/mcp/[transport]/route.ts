import { createMcpHandler } from "mcp-handler";
import { resolveAgentFromRequest } from "@/server/agents";
import { getMcpCtx, runWithMcpAuth } from "@/server/mcpAuthContext";
import { registerAlignedMcpTools } from "@/server/mcpTools";

const handler = createMcpHandler(
  (server) => registerAlignedMcpTools(server, getMcpCtx),
  { capabilities: { logging: {} } },
  { basePath: "/api/mcp", maxDuration: 60, verboseLogs: false },
);

async function routeHandler(req: Request) {
  return runWithMcpAuth(req, resolveAgentFromRequest, handler);
}

export { routeHandler as GET, routeHandler as POST, routeHandler as DELETE };
export const maxDuration = 60;

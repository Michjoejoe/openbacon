import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticate } from "@/lib/mcp/auth";
import { createBaconServer } from "@/lib/mcp/tools";

// The MCP entry point for Claude, ChatGPT and Microsoft Copilot. See docs/mcp.md.
// Stateless: every request gets its own server, so it runs fine on serverless.

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const caller = await authenticate(req);
  if (!caller) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Sign in to Bacon to use it from your assistant." }, id: null },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="bacon"' } },
    );
  }
  const server = createBaconServer(caller, new URL(req.url).origin);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export { handle as GET, handle as POST, handle as DELETE };

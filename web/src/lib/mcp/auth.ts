import { getCurrentUser, getOrganization } from "../data";

export type McpCaller = { userId: string; orgName: string; role: "admin" | "viewer" };

// Until Supabase Auth is in place (step 2), the MCP endpoint takes one shared dev token
// and acts as the demo user. Without MCP_DEV_TOKEN the endpoint refuses every call.
// Step 2 swaps this for OAuth: verify the Supabase JWT, check its audience, look up members.
export async function authenticate(req: Request): Promise<McpCaller | null> {
  const expected = process.env.MCP_DEV_TOKEN;
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!expected || !token || !safeEqual(token, expected)) return null;
  const [user, org] = await Promise.all([getCurrentUser(), getOrganization()]);
  return { userId: user.id, orgName: org.name, role: process.env.MCP_DEV_ROLE === "viewer" ? "viewer" : user.role };
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

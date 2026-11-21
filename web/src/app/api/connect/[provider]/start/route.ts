import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { getConnector } from "@/connectors";

// Step 1 of connecting: send the admin to the provider to grant read-only access.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { provider } = await params;
  const connector = getConnector(provider);
  if (!connector) return NextResponse.json({ error: "Unknown connector" }, { status: 404 });

  // Without keys, skip the provider and show results from test data.
  if (!connector.isConfigured()) {
    return NextResponse.redirect(new URL(`/connections/${connector.id}`, req.url));
  }

  const state = randomUUID();
  const redirectUri = new URL(`/api/connect/${connector.id}/callback`, req.url).toString();
  const res = NextResponse.redirect(connector.authorizeUrl({ state, redirectUri }));
  res.cookies.set("bacon_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}

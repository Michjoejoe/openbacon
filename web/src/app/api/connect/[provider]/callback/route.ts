import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { getConnector } from "@/connectors";
import { setGrant } from "@/connectors/grant-cookie";

// Step 2 of connecting: the provider sends the admin back here after granting access.
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { provider } = await params;
  const connector = getConnector(provider);
  if (!connector) return NextResponse.json({ error: "Unknown connector" }, { status: 404 });

  const back = (query = "") => new URL(`/connections/${connector.id}${query}`, req.url);
  const expected = req.cookies.get("bacon_oauth_state")?.value;
  if (!expected || expected !== req.nextUrl.searchParams.get("state")) {
    return NextResponse.redirect(back("?error=" + encodeURIComponent("The sign-in expired. Try again.")));
  }

  const state = randomUUID();
  const redirectUri = new URL(`/api/connect/${connector.id}/callback`, req.url).toString();
  try {
    const result = await connector.completeGrant(req.nextUrl.searchParams, { redirectUri, state });
    // One more round trip: keep a fresh state for it.
    if ("redirect" in result) {
      const res = NextResponse.redirect(result.redirect);
      res.cookies.set("bacon_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
      return res;
    }
    const res = NextResponse.redirect(back());
    res.cookies.delete("bacon_oauth_state");
    await setGrant(res, connector.id, result.grant);
    return res;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Access was not granted";
    return NextResponse.redirect(back("?error=" + encodeURIComponent(message)));
  }
}

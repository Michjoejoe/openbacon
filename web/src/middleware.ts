import { NextResponse, type NextRequest } from "next/server";
import { isProduction, supabaseEnv } from "./lib/auth/config";
import { isPublicPath } from "./lib/auth/routes";
import { updateSession } from "./lib/supabase/middleware";

// Sends people who aren't signed in to /login. Interview links, shared views and the
// MCP endpoint stay open (see lib/auth/routes.ts). Without Supabase keys this does nothing:
// the app runs on demo data as the demo user.
export async function middleware(request: NextRequest) {
  const env = supabaseEnv();
  // Without keys the app is an open demo. In production that would be a missing setting,
  // not a demo, so fail closed.
  if (!env) return isProduction() ? new NextResponse("Bacon is not configured.", { status: 503 }) : NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/mcp")) return NextResponse.next();

  const { response, user } = await updateSession(request, env);
  if (user || isPublicPath(pathname)) return response;

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Skip Next's own files and static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|mascot/|scenes/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

// Which paths need a signed-in member. Everything not listed here does.
// - /i/[token], /api/interview: interview links and what they call. Employees never log in.
// - /share/*: shared views, opened without an account.
// - /api/mcp: has its own bearer auth (OAuth later, see docs/plan-mcp.md).
// - /login, /auth/*: the sign-in flow itself.
// /oauth/consent is NOT public: it needs a session, and the login page sends the person
// back to it with its query string intact.
const publicRoots = ["/i", "/api/interview", "/share", "/api/mcp", "/login", "/auth", "/.well-known"];

export function isPublicPath(pathname: string) {
  return publicRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

// Where to go after sign-in. Only same-site paths, so the next parameter can't be used
// to send people to another site.
export function safeNext(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/auth/")) return fallback;
  return next;
}

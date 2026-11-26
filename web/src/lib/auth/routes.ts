// Which paths need a signed-in member. Everything not listed here does.
// - /i/[token], /api/interview: interview links and what they call. Employees never log in.
// - /share/*: shared views, opened without an account.
// - /p/[key]: a programme's respondent page. The key is the only credential.
// - /api/mcp: has its own bearer auth (OAuth later, see docs/plan-mcp.md).
// - /login, /auth/*: the sign-in flow itself.
// /oauth/consent is NOT public: it needs a session, and the login page sends the person
// back to it with its query string intact.
const publicRoots = ["/i", "/p", "/api/interview", "/share", "/api/mcp", "/login", "/auth", "/.well-known", "/robots.txt"];

export function isPublicPath(pathname: string) {
  return publicRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

// Where to go after sign-in. Only same-site paths, so the next parameter can't be used
// to send people to another site.
export function safeNext(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/")) return fallback;
  // Browsers drop tabs and newlines and read "\\" as "/", so "/\t/evil.com" would leave the
  // site. Refuse control characters and backslashes, then check where the URL really goes.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  const base = "https://bacon.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base) return fallback;
  const path = url.pathname + url.search + url.hash;
  if (path.startsWith("/login") || path.startsWith("/auth/")) return fallback;
  return path;
}

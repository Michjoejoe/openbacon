import "server-only";

// A small limit per caller for public routes that cost money to answer. Kept in memory, so
// it is per server instance: it stops one browser hammering a link, not a determined attacker.
const hits = new Map<string, number[]>();

const MAX_KEYS = 5_000;

export function allowed(key: string, max: number, windowMs: number, now = Date.now()) {
  // Forget callers that have gone quiet, so the map can't grow without bound.
  if (hits.size > MAX_KEYS) {
    for (const [k, times] of hits) if (!times.some((t) => now - t < windowMs)) hits.delete(k);
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  hits.set(key, [...recent, now]);
  return true;
}

export const clientKey = (headers: Headers) => headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

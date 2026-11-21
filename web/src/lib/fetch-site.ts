import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Reads a company's public website so Bacon can suggest relevant use cases.
// The URL comes from the user, so the server must never be tricked into fetching
// something internal: only http(s), default ports, public addresses, few redirects.

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 12_000;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;

export class SiteError extends Error {}

/** True for loopback, private, link-local, carrier-grade NAT and other non-public addresses. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9") || v6.startsWith("fea") || v6.startsWith("feb");
}

export function normaliseUrl(raw: string): URL {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new SiteError("That doesn't look like a web address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new SiteError("Only web addresses (http or https) can be read.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new SiteError("Only standard web ports can be read.");
  if (url.username || url.password) throw new SiteError("Addresses with a login can't be read.");
  if (!url.hostname.includes(".") || url.hostname.endsWith(".local") || url.hostname.endsWith(".internal")) {
    throw new SiteError("Use your company's public web address.");
  }
  return url;
}

async function assertPublic(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (addresses.length === 0) throw new SiteError("Bacon couldn't find that website.");
  // Every address the name points to must be public. (The fetch resolves again; for the
  // small window that leaves, production should fetch through an egress proxy.)
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new SiteError("Use your company's public web address.");
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
}

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Visible text from an HTML page: title, description and body text, without scripts or markup. */
export function extractText(html: string) {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const description = decode(
    html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
      "",
  ).trim();
  const body = decode(
    html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
  return { title, description, text: body.slice(0, MAX_TEXT) };
}

export async function fetchSite(raw: string) {
  let url = normaliseUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url);
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "User-Agent": "BaconBot/0.1 (+https://heybacon.ai)", Accept: "text/html" },
        cache: "no-store",
      });
    } catch {
      throw new SiteError("Bacon couldn't reach that website.");
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new SiteError("The website sent Bacon somewhere it couldn't follow.");
      url = normaliseUrl(new URL(next, url).toString());
      continue;
    }
    if (!res.ok) throw new SiteError(`The website answered with an error (${res.status}).`);
    if (!(res.headers.get("content-type") ?? "").includes("html")) throw new SiteError("That address isn't a web page.");
    return { url: url.toString(), ...extractText(await readCapped(res)) };
  }
  throw new SiteError("The website redirected too many times.");
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Small signed values for cookies the browser holds but must not be able to change.
// GRANT_SIGNING_SECRET if set; otherwise the Entra client secret, which only exists where
// a real connection can be made.
const secret = () => process.env.GRANT_SIGNING_SECRET || process.env.ENTRA_CLIENT_SECRET || "";

const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function sign(value: unknown): string | null {
  if (!secret()) return null;
  const body = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function verify<T>(signed: string | undefined): T | null {
  if (!signed || !secret()) return null;
  const [body, sig] = signed.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(mac(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString()) as T;
  } catch {
    return null;
  }
}

/** A stable secret value for a label, e.g. a link key that can be shown again. Null without a secret. */
export function derivedKey(label: string): string | null {
  if (!secret()) return null;
  return createHmac("sha256", secret()).update(`derived:${label}`).digest("base64url").slice(0, 32);
}

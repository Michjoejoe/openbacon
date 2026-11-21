import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { currentMember } from "@/lib/auth/member";
import { sign, verify } from "@/lib/signed";
import type { ConnectionGrant, ProviderId } from "./types";

// Until grants live in the connections table, they sit in a cookie. It is signed and tied to
// the organisation, so it can't be edited or carried over to another organisation.

const name = (id: ProviderId) => `bacon_grant_${id}`;
type Stored = { orgId: string; grant: ConnectionGrant };

const currentOrg = async () => (await currentMember())?.orgId ?? "demo";

export async function setGrant(res: NextResponse, id: ProviderId, grant: ConnectionGrant) {
  const value = sign({ orgId: await currentOrg(), grant } satisfies Stored);
  if (!value) throw new Error("Connections aren't set up on this server.");
  res.cookies.set(name(id), value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

export async function readGrant(req: NextRequest, id: ProviderId): Promise<ConnectionGrant | null> {
  const stored = verify<Stored>(req.cookies.get(name(id))?.value);
  if (!stored || stored.orgId !== (await currentOrg())) return null;
  return stored.grant;
}

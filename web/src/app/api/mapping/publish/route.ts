import { NextResponse } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { publishRound } from "@/lib/mapping/round";

// Shares the result with everyone who has the link. Only the AI lead decides when.
export async function POST() {
  const denied = await adminOnly();
  if (denied) return denied;
  return (await publishRound()) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Nothing to publish" }, { status: 409 });
}

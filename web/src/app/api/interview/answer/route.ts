import { NextResponse, type NextRequest } from "next/server";
import { MAX_TASKS } from "@/lib/interview/week-map";
import { deleteAnswer, getAnswer, saveVolunteer, updateAnswer } from "@/lib/mapping/public";
import { isCard } from "@/lib/interview/validate";
import { allowed, clientKey } from "@/lib/rate-limit";

// Someone's own answer, reached with the key only their browser or link holds.
export async function POST(req: NextRequest) {
  let body: { action?: unknown; token?: unknown; key?: unknown; cards?: unknown; contact?: unknown; titles?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { action, token, key, cards } = body;
  if (typeof token !== "string" || typeof key !== "string" || !key) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!allowed(`answer:${clientKey(req.headers)}`, 30, 60_000)) return NextResponse.json({ error: "busy" }, { status: 429 });

  if (action === "read") {
    const answer = await getAnswer(token, key);
    return answer ? NextResponse.json(answer) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (action === "delete") {
    return (await deleteAnswer(token, key)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (action === "volunteer") {
    const contact = typeof body.contact === "string" ? body.contact.slice(0, 120) : "";
    const titles = Array.isArray(body.titles) ? body.titles.filter((t): t is string => typeof t === "string").slice(0, MAX_TASKS) : [];
    return (await saveVolunteer(token, key, contact, titles)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (action === "update") {
    if (!Array.isArray(cards) || !cards.length || cards.length > MAX_TASKS || !cards.every(isCard)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    return (await updateAnswer(token, key, cards)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}

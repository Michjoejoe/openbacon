import { NextResponse, type NextRequest } from "next/server";
import { adminOnly } from "@/lib/auth/guard";
import { getAccount } from "@/lib/account";
import { cleanPlan } from "@/lib/interview/plan";
import { purposeOr } from "@/lib/interview/purposes";
import { startRound } from "@/lib/mapping/round";
import { headcount, MAX_DEPARTMENTS } from "@/lib/validate";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Starts a mapping round. Sign-in is checked by the middleware.
export async function POST(req: NextRequest) {
  const denied = await adminOnly();
  if (denied) return denied;
  let body: { purpose?: unknown; question?: unknown; deadline?: unknown; industry?: unknown; departments?: unknown; plan?: unknown; followUp?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { question, deadline, industry } = body;
  const departments = Array.isArray(body.departments)
    ? body.departments
        .filter((d): d is { name: string; people?: unknown } => typeof d?.name === "string" && !!d.name.trim())
        .slice(0, MAX_DEPARTMENTS)
        .map((d) => ({ name: d.name.trim().slice(0, 80), people: headcount(d.people) }))
    : [];
  if (typeof question !== "string" || !question.trim() || !isDate(deadline) || !departments.length) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const purpose = purposeOr(body.purpose);
  const language = (await getAccount())?.org.locale ?? "en";
  const ok = await startRound({
    purpose,
    language,
    question: question.trim().slice(0, 200),
    deadline,
    industry: typeof industry === "string" ? industry.slice(0, 80) : null,
    departments,
    // Bacon's plan as the AI lead left it, cut to the same limits the database checks.
    plan: cleanPlan(body.plan, purpose, language),
    followUp: body.followUp === true,
  });
  if (!ok) return NextResponse.json({ error: "Only an admin can start a mapping." }, { status: 403 });
  return NextResponse.json({ ok: true });
}

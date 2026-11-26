import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

// POST only, so a link or prefetch can't sign anyone out.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  // Switching account keeps the way back, e.g. to an invitation. Only to our own pages.
  const form = await request.formData().catch(() => null);
  const next = form?.get("next");
  const login = typeof next === "string" && next ? `/login?next=${encodeURIComponent(safeNext(next))}` : "/login?signed_out=1";
  return NextResponse.redirect(new URL(supabase ? login : "/", request.url), { status: 303 });
}

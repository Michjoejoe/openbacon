import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

// Microsoft, Google, SSO and email links all land here. Swaps the code for a session,
// then sends people without an organisation to onboarding.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const supabase = await createClient();
  if (!supabase) return NextResponse.redirect(new URL("/", origin));

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("Missing code") };

  if (error) {
    const back = new URL("/login", origin);
    back.searchParams.set("error", "callback");
    if (next !== "/") back.searchParams.set("next", next);
    return NextResponse.redirect(back);
  }

  // An invite link joins an organisation itself, so it skips creating one.
  if (next.startsWith("/invite/")) return NextResponse.redirect(new URL(next, origin));

  const { count } = await supabase.from("members").select("id", { count: "exact", head: true });
  if (!count) return NextResponse.redirect(new URL(`/onboarding?next=${encodeURIComponent(next)}`, origin));
  return NextResponse.redirect(new URL(next, origin));
}

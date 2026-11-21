import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST only, so a link or prefetch can't sign anyone out.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  return NextResponse.redirect(new URL(supabase ? "/login?signed_out=1" : "/", request.url), { status: 303 });
}

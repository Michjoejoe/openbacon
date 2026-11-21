"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  if (!supabase) redirect("/");
  const { data } = await supabase.rpc("accept_invite", { p_token: token });
  redirect(data === true ? "/" : `/invite/${token}`);
}

"use server";

import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type OrgState = { status: "idle" | "error"; message?: string };

// Creates the organisation with the signed-in person as admin, then starts the setup.
export async function createOrganization(_prev: OrgState, formData: FormData): Promise<OrgState> {
  const name = String(formData.get("name") ?? "").trim();
  const t = (await getT()).onboarding.org;
  if (name.length < 2) return { status: "error", message: t.nameMissing };
  const supabase = await createClient();
  if (!supabase) redirect("/onboarding");

  const { error } = await supabase.rpc("create_organization", { org_name: name, claim_domain: formData.get("claim") === "on" });
  if (error) return { status: "error", message: t.createFailed };
  redirect("/onboarding?step=company");
}

// Asks the admins of the organisation that owns the person's email domain to let them in.
export async function requestToJoin(formData: FormData) {
  const supabase = await createClient();
  if (!supabase) redirect("/onboarding");
  await supabase.rpc("request_to_join", { org: String(formData.get("org") ?? "") });
  redirect("/onboarding");
}

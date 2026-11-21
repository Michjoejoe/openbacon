import "server-only";
import { ideaFromLibrary, libraryById, suggestFor } from "../library";
import { inLanguage } from "../library-da";
import { createClient } from "../supabase/server";
import type { UseCase } from "../types";
import type { StartRoundInput } from "./types";

export const seedIdeas = (input: Pick<StartRoundInput, "departments" | "industry">, today: string) =>
  suggestFor({ industry: input.industry ?? undefined, departments: input.departments, limit: 12 })
    .map((s) => ideaFromLibrary(s.entry.id, input.departments, today))
    .filter((u): u is UseCase => u !== null);

/** Fills the catalogue with Bacon's suggestions, so it is never empty on day one. */
export async function seedCatalogue(orgId: string, input: Pick<StartRoundInput, "departments" | "industry">) {
  const supabase = (await createClient())!;
  const { data: teams } = await supabase.from("teams").select("id, name").eq("org_id", orgId);
  const teamId = new Map((teams ?? []).map((t) => [t.name, t.id]));
  const { data: org } = await supabase.from("organizations").select("locale").eq("id", orgId).single();
  const seeds = seedIdeas(input, new Date().toISOString().slice(0, 10)).map((u) => {
    const libraryId = u.id.replace(/^lib-/, "");
    const entry = libraryById(libraryId);
    const text = entry ? inLanguage(entry, org?.locale ?? "en") : null;
    return {
      org_id: orgId,
      team_id: teamId.get(u.team) ?? null,
      title: text?.title ?? u.title,
      description: text?.problem ?? u.description,
      est_hours_per_year: u.estHoursPerYear,
      origin: "library",
      library_id: libraryId,
    };
  });
  const { error } = await supabase.from("use_cases").upsert(seeds, { onConflict: "org_id,library_id", ignoreDuplicates: true });
  if (error) console.error("[mapping] suggestions failed", error.code);
}

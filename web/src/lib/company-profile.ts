import { guessIndustry, INDUSTRIES, suggestFor, type IndustryId, type Pick } from "./library";

// What Bacon understood about a company from its website: what it does, its industry,
// and which ideas from the starter library fit it best.

export type CustomerType = "business" | "consumers" | "both" | "public";

export type CompanyProfile = {
  url: string;
  summary: string;
  industry: IndustryId | null;
  customers: CustomerType | null;
  picks: Pick[];
  usedExample: boolean;
};

export const CUSTOMER_LABELS: Record<CustomerType, string> = {
  business: "Sells to businesses",
  consumers: "Sells to consumers",
  both: "Sells to businesses and consumers",
  public: "Serves the public",
};

export const isIndustry = (v: unknown): v is IndustryId => INDUSTRIES.some((i) => i.id === v);

/** Without an API key: guess the industry from the words on the page and pick from the library. */
export function exampleProfile(site: { url: string; title: string; description: string; text: string }): CompanyProfile {
  const industry = guessIndustry(`${site.title} ${site.description} ${site.text}`);
  const picks = suggestFor({ industry: industry ?? undefined, departments: [], limit: 5 }).map((s) => ({ id: s.entry.id, why: s.why }));
  const summary = site.description || site.title || "Bacon couldn't tell what you do from the front page.";
  return { url: site.url, summary: summary.slice(0, 240), industry, customers: null, picks, usedExample: true };
}

import { describe, expect, it } from "vitest";
import { SIZE_RANGES } from "../company-size";
import { INDUSTRIES } from "../library";
import { SOURCES } from "../nav";
import { planSteps } from "../start-plan";
import { messagesFor } from "./messages";

// Text for things defined outside the dictionaries: every id needs a label in both languages.
describe("mapping, settings, onboarding, connections and sign-in text", () => {
  for (const locale of ["da", "en"] as const) {
    const t = messagesFor(locale);

    it(`names every start plan step, size, industry and source (${locale})`, () => {
      for (const step of planSteps) expect(t.onboarding.plan.steps[step.id].title, step.id).toBeTruthy();
      for (const range of SIZE_RANGES) expect(t.onboarding.sizes[range.id], range.id).toBeTruthy();
      for (const industry of INDUSTRIES) expect(t.onboarding.industries[industry.id], industry.id).toBeTruthy();
      for (const source of SOURCES) expect(t.connections.finds[source.id], source.id).toBeTruthy();
    });
  }

  it("speaks Danish", () => {
    const da = messagesFor("da");
    expect(da.settings.title).toBe("Indstillinger");
    expect(da.mapping.start.startMapping).toBe("Start interviews");
    expect(da.nav.mapping).toBe("Interviews");
    expect(da.connections.overview.connect("Microsoft Entra")).toBe("Forbind Microsoft Entra");
    expect(da.auth.login.signIn).toBe("Log ind");
    expect(da.auth.login.sendLink).toBe("Send mig et link");
    expect(da.onboarding.sizes["501-1000"]).toBe("501–1.000");
    expect(da.onboarding.plan.summary.departments(1, 6)).toBe("1 afdeling · 6 personer");
    expect(da.mapping.running.progress(3, 12, "2. december")).toBe("3 af 12 personer indtil nu · lukker 2. december");
  });

  it("counts in English", () => {
    const en = messagesFor("en");
    expect(en.onboarding.plan.summary.departments(2, 1)).toBe("2 departments · 1 person");
    expect(en.mapping.running.progress(1, null, "2 December")).toBe("1 answer so far · closes 2 December");
    expect(en.settings.billing.price("712", true, "2 November 2027")).toBe("€712 a month, billed yearly (20% off). Renews 2 November 2027.");
  });
});

import { describe, expect, it } from "vitest";
import { analyseTenant, groupSmall } from "./entra";
import * as fixtures from "./fixtures/entra";

describe("analyseTenant", () => {
  const { apps, departments } = analyseTenant(fixtures);
  const app = (name: string) => apps.find((a) => a.name === name)!;

  it("counts people per department from active accounts only", () => {
    expect(departments.find((d) => d.name === "Sales")?.people).toBe(24); // the disabled account is left out
    expect(departments.some((d) => d.name === "No department")).toBe(false);
  });

  it("skips Microsoft's own apps and apps nobody consented to", () => {
    expect(apps.some((a) => a.name === "Microsoft Teams")).toBe(false);
  });

  it("counts everyone for tenant-wide consent and distinct people otherwise", () => {
    expect(app("Notion").userCount).toBe(fixtures.users.filter((u) => u.accountEnabled).length);
    expect(app("ChatGPT").userCount).toBe(18);
  });

  it("flags apps that read company data", () => {
    expect(app("Notion").hasDataAccess).toBe(true); // Files.Read.All
    expect(app("Claude").hasDataAccess).toBe(false); // sign-in only
  });

  it("never shows a department with fewer than five people for an app", () => {
    for (const a of apps) for (const n of Object.values(a.usersByDepartment)) expect(n).toBeGreaterThanOrEqual(5);
    // Teamtailor is used by 3 people in HR: too few to show at all.
    expect(app("Teamtailor").usersByDepartment).toEqual({});
  });

  it("never returns user ids", () => {
    expect(JSON.stringify({ apps, departments })).not.toMatch(/u-[a-z-]+-\d/);
  });
});

describe("groupSmall", () => {
  it("merges small groups into one when they reach the minimum together", () => {
    expect(groupSmall({ Sales: 9, HR: 3, IT: 2 })).toEqual({ Sales: 9, "Other departments": 5 });
  });

  it("drops small groups that stay too small together", () => {
    expect(groupSmall({ Sales: 9, HR: 3 })).toEqual({ Sales: 9 });
  });
});

import { describe, expect, it } from "vitest";
import { messagesFor } from "./i18n/messages";
import { breadcrumbs, currentItem, navFor } from "./nav";

const hrefs = (role: "admin" | "viewer") => navFor(role).flatMap((s) => s.items.map((i) => i.href));

describe("navFor", () => {
  it("gives admins the setup pages", () => {
    expect(hrefs("admin")).toEqual(expect.arrayContaining(["/", "/mapping", "/connections"]));
  });

  it("keeps the start plan out of the menu, under Settings", () => {
    expect(hrefs("admin")).not.toContain("/start");
    expect(currentItem("/start")?.key).toBe("settings");
    expect(breadcrumbs("/start", messagesFor("da").nav)).toEqual([
      { label: "Indstillinger", href: "/settings" },
      { label: "Startplan", href: "/start" },
    ]);
  });

  it("has its own way in to a new programme, right after the overview", () => {
    expect(hrefs("admin").slice(0, 2)).toEqual(["/", "/programmes/new"]);
    expect(currentItem("/programmes/new")?.key).toBe("newProgramme");
    expect(currentItem("/programmes/abc")?.key).toBe("programmes");
    expect(breadcrumbs("/programmes/new", messagesFor("da").nav).map((c) => c.label)).toEqual(["Indsatser", "Ny indsats"]);
  });

  it("leaves viewers with what they can read", () => {
    expect(hrefs("viewer")).toEqual(["/", "/ideas", "/register"]);
  });
});

describe("breadcrumbs", () => {
  it("names the menu item in the reader's language", () => {
    expect(breadcrumbs("/connections/entra", messagesFor("en").nav)[0]).toEqual({ label: "Connections", href: "/connections" });
    expect(breadcrumbs("/connections/entra", messagesFor("da").nav)).toEqual([
      { label: "Forbindelser", href: "/connections" },
      { label: "Microsoft Entra", href: "/connections/entra" },
    ]);
    expect(breadcrumbs("/ideas", messagesFor("da").nav)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { messagesFor } from "./i18n/messages";
import { breadcrumbs, navFor } from "./nav";

const hrefs = (role: "admin" | "viewer") => navFor(role).flatMap((s) => s.items.map((i) => i.href));

describe("navFor", () => {
  it("gives admins the setup pages", () => {
    expect(hrefs("admin")).toEqual(expect.arrayContaining(["/", "/start", "/mapping", "/connections"]));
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

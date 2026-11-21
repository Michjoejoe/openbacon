import { describe, expect, it } from "vitest";
import { ownRoleChange } from "./roles";

describe("ownRoleChange", () => {
  it("lets an admin step down when another admin remains", () => {
    expect(ownRoleChange("admin", "viewer", 2, "en").ok).toBe(true);
  });

  it("stops the last admin stepping down", () => {
    expect(ownRoleChange("admin", "viewer", 1, "en")).toEqual({ ok: false, message: "You're the only admin. Make someone else admin first." });
  });

  it("never lets a viewer make themselves admin", () => {
    expect(ownRoleChange("viewer", "admin", 3, "en")).toEqual({ ok: false, message: "Only an admin can change this." });
  });

  it("does nothing when the role stays the same", () => {
    expect(ownRoleChange("viewer", "viewer", 1, "en").ok).toBe(true);
  });

  it("explains in Danish", () => {
    expect(ownRoleChange("admin", "viewer", 1, "da")).toEqual({ ok: false, message: "Du er den eneste admin. Gør en anden til admin først." });
    expect(ownRoleChange("viewer", "admin", 3, "da")).toEqual({ ok: false, message: "Kun en admin kan ændre det her." });
  });
});

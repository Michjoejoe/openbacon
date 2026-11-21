import { describe, expect, it } from "vitest";
import { da } from "./da";
import { en } from "./en";

// Every leaf, as "path: value", so a missing or empty text points at its key.
function leaves(obj: object, path = ""): [string, unknown][] {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === "object" ? leaves(v, `${path}${k}.`) : [[`${path}${k}`, v] as [string, unknown]]));
}

describe("admin dictionaries", () => {
  it("have the same keys in Danish and English", () => {
    expect(leaves(da).map(([k]) => k)).toEqual(leaves(en).map(([k]) => k));
  });

  it("have no empty texts", () => {
    for (const [key, value] of [...leaves(da), ...leaves(en)]) {
      if (typeof value === "string") expect(value.trim(), key).not.toBe("");
    }
  });

  it("have functions where English has functions", () => {
    const daLeaves = new Map(leaves(da));
    for (const [key, value] of leaves(en)) expect(typeof daLeaves.get(key), key).toBe(typeof value);
  });
});

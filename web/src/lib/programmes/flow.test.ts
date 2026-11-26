import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { xlsx, zip } from "../xlsx";
import { readXlsx, XlsxError } from "../xlsx-read";
import { parseConfig } from "./config";
import { MAX_IMPORT_ROWS, parseDelimited, readCompanies } from "./import";
import { inviteMessage, inviteState } from "./invite";
import { programmeNumbers } from "./progress";
import { canOpen, cohorts, eligible, personStep, programmeSteps } from "./steps";
import type { CardRow, Participant } from "./types";

const enc = (s: string) => new TextEncoder().encode(s);

/** A zip with deflated parts, the way Excel writes them (our own writer stores them as they are). */
function deflatedZip(files: Record<string, string>): Uint8Array {
  const stored = zip(Object.entries(files).map(([name, text]) => ({ name, data: new Uint8Array(deflateRawSync(enc(text))) })));
  const view = new DataView(stored.buffer);
  // Mark each part as deflated, in the local and the central header.
  for (let i = 0; i + 4 <= stored.length; i++) {
    const sig = view.getUint32(i, true);
    if (sig === 0x04034b50) view.setUint16(i + 8, 8, true);
    if (sig === 0x02014b50) view.setUint16(i + 10, 8, true);
  }
  return stored;
}

describe("reading a workbook", () => {
  it("reads what our own writer makes, so the template round-trips", async () => {
    const rows = await readXlsx(xlsx([{ name: "Virksomheder", rows: [["Virksomhed", "Mail"], ["Café Æ & Ø <1>", "a@b.dk"], ["Tal", 7]] }]));
    expect(rows).toEqual([["Virksomhed", "Mail"], ["Café Æ & Ø <1>", "a@b.dk"], ["Tal", "7"]]);
  });

  it("reads Excel's own layout: deflated parts, shared strings, gaps and a sheet that isn't sheet1", async () => {
    const rows = await readXlsx(
      deflatedZip({
        "xl/workbook.xml": '<workbook xmlns:r="x"><sheets><sheet name="Liste" sheetId="4" r:id="rId9"/><sheet name="Andet" sheetId="1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId9" Target="worksheets/sheet4.xml"/></Relationships>',
        "xl/sharedStrings.xml": "<sst><si><t>Virksomhed</t></si><si><t>Hold</t></si><si><r><t xml:space=\"preserve\">Fjord</t></r><r><t>hotel &amp; Spa</t></r></si><si/></sst>",
        "xl/worksheets/sheet1.xml": "<worksheet><sheetData><row><c><v>wrong</v></c></row></sheetData></worksheet>",
        "xl/worksheets/sheet4.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"/><row r="3"><c r="A3" s="2" t="s"><v>2</v></c><c r="B3" s="1"/><c r="C3" t="str"><f>A1</f><v>A</v></c><c r="D3" t="e"><v>#N/A</v></c></row></sheetData></worksheet>',
      }),
    );
    expect(rows).toEqual([["Virksomhed", "", "Hold"], [], ["Fjordhotel & Spa", "", "A", ""]]);
  });

  it("refuses what isn't a workbook, and a part that unpacks to something huge", async () => {
    await expect(readXlsx(enc("Virksomhed;Mail"))).rejects.toThrow(XlsxError);
    await expect(readXlsx(zip([{ name: "readme.txt", data: enc("hi") }]))).rejects.toThrow(XlsxError);
    await expect(readXlsx(deflatedZip({ "xl/worksheets/sheet1.xml": " ".repeat(21_000_000) }))).rejects.toThrow("too large");
  });
});

describe("reading a list of companies", () => {
  it("splits pasted cells, semicolons and commas, with quotes and line breaks in a cell", () => {
    expect(parseDelimited("a\tb\r\n1\t2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseDelimited('﻿Navn;Note\n"Hus, Have; og ""Fritid""";"to\nlinjer"')).toEqual([["Navn", "Note"], ['Hus, Have; og "Fritid"', "to\nlinjer"]]);
    expect(parseDelimited("a,b\nc,d")).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("finds the columns by their headings in any order, and says which it doesn't use", () => {
    const r = readCompanies([["", ""], ["CVR", "E-mail", "Firma", "Hold", "Niveau", "Kontaktperson"], ["123", "A@B.dk", "Fjordhotel", "A", "Øvet", "Ane"]], []);
    expect(r.unused).toEqual(["CVR"]);
    expect(r.rows).toEqual([{ line: 3, problem: null, company: { name: "Fjordhotel", contactName: "Ane", contactEmail: "a@b.dk", cohort: "A", track: "Øvet" } }]);
  });

  it("reads a list without headings in the template's order", () => {
    expect(readCompanies([["Fjordhotel", "Ane", "a@b.dk", "A", "Øvet"]], []).rows[0].company.contactName).toBe("Ane");
  });

  it("finds missing names, bad emails, doubles and companies already in the programme", () => {
    const r = readCompanies([["Virksomhed", "Mail"], ["Fjordhotel", "x"], ["fjordhotel ", "a@b.dk"], ["FJORDHOTEL", "c@d.dk"], ["", "a@b.dk"], ["Havnens  Café", ""], ["Uden mail", ""], ["To mails", "a@b.dk, c@d.dk"], ["", ""]], ["havnens café"]);
    expect(r.rows.map((x) => x.problem)).toEqual(["badEmail", null, "duplicate", "noName", "exists", "noEmail", "badEmail"]);
  });

  it("reads at most the limit and says so", () => {
    const r = readCompanies([["Virksomhed"], ...Array.from({ length: MAX_IMPORT_ROWS + 5 }, (_, i) => [`Firma ${i}`])], []);
    expect(r.rows).toHaveLength(MAX_IMPORT_ROWS);
    expect(r.truncated).toBe(true);
  });
});

const person = (orgId: string, over: Partial<Participant> = {}): Participant => ({
  orgId, name: orgId, cohort: "A", track: null, consent: "given", contactName: null, contactEmail: null, inviteUrl: null, links: [], openStage: null, baselineDone: false, ...over,
});
const card = (unit: string, stage: CardRow["stage"]): CardRow => ({ unit, stage, title: "T", minutesPerWeek: 60, hoursSavedPerWeek: 1, isFocus: false, interviews: 1 });
const pulse = (unit: string) => ({ unit, period: "2026-11-16", answers: 1, minutes: 30, progress: 3, tools: {}, learned: null });

// Five companies, one on each step.
const people = [person("new", { consent: "pending" }), person("ready", { cohort: "B" }), person("based", { baselineDone: true }), person("pulsing", { baselineDone: true }), person("done", { baselineDone: true }), person("gone", { consent: "withdrawn" })];
const numbers = programmeNumbers({
  units: ["ready", "based", "pulsing", "done"],
  cards: [card("based", "baseline"), card("pulsing", "baseline"), card("done", "baseline"), card("done", "end")],
  tools: [],
  pulse: [pulse("pulsing"), pulse("done")],
});
const config = parseConfig({ profile: { id: "tools-and-tasks", version: 1 }, target: 30 })!;
const programme = { scope: "cluster" as const, participantList: people, numbers, config };
const unit = (id: string) => numbers.units.find((u) => u.unit === id);

describe("the staircase", () => {
  it("puts every company on one step", () => {
    expect(people.map((x) => personStep(x, unit(x.orgId)))).toEqual(["consent", "baseline", "pulse", "end", "completed", "withdrawn"]);
  });

  it("counts each step against the goal, and points at the first one that isn't finished", () => {
    const s = programmeSteps(programme);
    expect(s.steps.map((x) => [x.id, x.done, x.of, x.state])).toEqual([
      ["recruit", 5, 30, "current"],
      ["consent", 4, 5, "upcoming"],
      ["baseline", 3, 4, "upcoming"],
      ["pulse", 2, 3, "upcoming"],
      ["end", 1, 3, "upcoming"],
    ]);
    expect(s).toMatchObject({ completed: 1, target: 30 });
  });

  it("is never finished while there is nobody to count", () => {
    const none = programmeSteps({ ...programme, participantList: [], numbers: programmeNumbers({ units: [], cards: [], tools: [] }), config: { ...config, target: null } });
    expect(none.steps[0]).toMatchObject({ id: "recruit", done: 0, of: 1, state: "current" });
    expect(none.steps.slice(1).every((x) => x.state === "upcoming")).toBe(true);
  });

  it("has no recruiting or consent in a programme for one company", () => {
    expect(programmeSteps({ ...programme, scope: "single" }).steps.map((x) => x.id)).toEqual(["baseline", "pulse", "end"]);
  });

  it("keeps a sensible goal and drops anything else", () => {
    expect([30, 0, 2.5, "30", 5000].map((target) => parseConfig({ profile: { id: "tools-and-tasks", version: 1 }, target })?.target)).toEqual([30, null, null, null, null]);
  });
});

describe("opening a conversation", () => {
  it("only reaches companies that are missing it", () => {
    expect(eligible(programme, "baseline")).toEqual(["new", "ready"]);
    expect(eligible(programme, "baseline", "B")).toEqual(["ready"]);
    expect(eligible(programme, "end")).toEqual(["based", "pulsing"]);
    expect(eligible(programme, "followup")).toEqual(["done"]);
    expect(cohorts(people)).toEqual(["A", "B"]);
  });

  it("never starts an open one over", () => {
    const open = person("x", { openStage: { stage: "baseline", url: "u" } });
    expect(canOpen("baseline", open, undefined)).toBe(false);
  });
});

describe("the invitation", () => {
  it("is in the programme's language and only has the links that apply", () => {
    const da = inviteMessage("da", { contact: "Ane", company: "Fjordhotel", programme: "AI i praksis", inviteUrl: "https://x/invite/1", email: "ane@fjord.dk", link: "https://x/p/1" });
    expect(da).toContain("Hej Ane");
    expect(da).toContain("https://x/invite/1");
    expect(da).toContain("en AI");
    expect(da).toContain("Log ind med ane@fjord.dk");
    const en = inviteMessage("en", { contact: null, company: "Fjordhotel", programme: "P", inviteUrl: null, email: "ane@fjord.dk", link: "https://x/p/1" });
    expect(en.startsWith("Hi\n")).toBe(true);
    expect(en).not.toContain("1. ");
    // No invitation, no word about who can use it.
    expect(en).not.toContain("ane@fjord.dk");
  });
});

describe("an invitation's time", () => {
  const now = new Date("2026-11-24T12:00:00Z");
  const at = (expiresAt: string | null, used = false, consent = "pending") => inviteState({ consent, invite: { expiresAt, used } }, now);

  it("is valid, runs out soon, has run out or has been used", () => {
    expect(at("2026-12-20T09:00:00Z")).toBe("valid");
    expect(at("2026-12-01T23:00:00Z")).toBe("soon");
    expect(at("2026-12-02T00:00:00Z")).toBe("valid");
    expect(at("2026-11-24T12:00:00Z")).toBe("expired");
    expect(at("2026-12-20T09:00:00Z", true)).toBe("used");
  });

  it("says nothing once the company has answered, or when it isn't known", () => {
    expect(at("2026-01-01T00:00:00Z", false, "given")).toBeNull();
    expect(inviteState({ consent: "pending", invite: null }, now)).toBeNull();
    expect(at(null)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { tools, useCases } from "./demo-data";
import {
  applyIdeasView,
  applyRegisterView,
  describeIdeasView,
  describeRegisterView,
  IDEAS_DEFAULT,
  IDEAS_PARAM_NAMES,
  parseIdeasView,
  parseRegisterView,
  REGISTER_DEFAULT,
  REGISTER_PARAM_NAMES,
  toCsv,
  toEmailHtml,
  toEmailText,
  viewToParams,
} from "./views";

describe("ideas view", () => {
  it("round-trips through the URL, so a shared link shows the same view", () => {
    const view = { ...IDEAS_DEFAULT, status: "new" as const, depts: ["Sales", "Finance"], owner: "no" as const, q: "quote" };
    const params = viewToParams(view, IDEAS_DEFAULT, IDEAS_PARAM_NAMES);
    expect(params.toString()).toBe("status=new&dept=Sales%2CFinance&owner=no&q=quote");
    expect(parseIdeasView(params)).toEqual(view);
  });

  it("keeps links short by leaving defaults out", () => {
    expect(viewToParams(IDEAS_DEFAULT, IDEAS_DEFAULT, IDEAS_PARAM_NAMES).toString()).toBe("");
  });

  it("ignores values it doesn't know instead of breaking", () => {
    const v = parseIdeasView(new URLSearchParams("status=hacked&sort=nope&owner=maybe"));
    expect(v).toMatchObject({ status: "all", sort: "hours", owner: "any" });
  });

  it("filters and counts per status", () => {
    const sales = applyIdeasView(useCases, { ...IDEAS_DEFAULT, depts: ["Sales"] });
    expect(sales.rows.map((u) => u.team)).toEqual(["Sales", "Sales"]);
    expect(sales.counts.new).toBe(2);
    expect(sales.counts.pilot).toBe(0);
  });

  it("sorts by hours by default, largest first", () => {
    const { rows } = applyIdeasView(useCases, IDEAS_DEFAULT);
    const hours = rows.map((u) => u.estHoursPerYear);
    expect(hours).toEqual([...hours].sort((a, b) => b - a));
  });

  it("does not count stopped ideas as time saved", () => {
    const all = applyIdeasView(useCases, IDEAS_DEFAULT);
    const stopped = useCases.filter((u) => u.status === "stopped").reduce((n, u) => n + u.estHoursPerYear, 0);
    expect(all.hours).toBe(useCases.reduce((n, u) => n + u.estHoursPerYear, 0) - stopped);
  });

  it("describes the filters in plain words for the share page", () => {
    expect(describeIdeasView({ ...IDEAS_DEFAULT, status: "pilot", depts: ["Sales"], owner: "no" }, "en")).toBe("Pilot · Sales · Without an owner");
  });

  it("describes the filters in Danish", () => {
    expect(describeIdeasView({ ...IDEAS_DEFAULT, status: "pilot", depts: ["Salg"], owner: "no" }, "da")).toBe("Pilot · Salg · Uden ejer");
    expect(describeIdeasView({ ...IDEAS_DEFAULT, status: "rolled_out", q: "noter" }, "da")).toBe('Rullet ud · Søgning: "noter"');
    expect(describeIdeasView(IDEAS_DEFAULT, "da")).toBe("Alle statusser");
  });
});

describe("register view", () => {
  it("round-trips through the URL", () => {
    const view = { ...REGISTER_DEFAULT, risks: ["high_risk" as const, "art50" as const], personal: true, source: "login" as const };
    const params = viewToParams(view, REGISTER_DEFAULT, REGISTER_PARAM_NAMES);
    expect(parseRegisterView(params)).toEqual(view);
  });

  it("puts what needs the AI lead first", () => {
    const { rows } = applyRegisterView(tools, REGISTER_DEFAULT);
    expect(rows[0].riskClass).toBe("high_risk");
    expect(rows[0].ownerName).toBeNull();
  });

  it("combines filters", () => {
    const { rows } = applyRegisterView(tools, { ...REGISTER_DEFAULT, owner: "no", personal: true });
    expect(rows.every((t) => !t.ownerName && t.personalData)).toBe(true);
    expect(rows.length).toBeGreaterThan(0);
  });

  it("describes the filters in plain words, in either language", () => {
    const view = { ...REGISTER_DEFAULT, risks: ["high_risk" as const], source: "login" as const, personal: true };
    expect(describeRegisterView(view, "en")).toBe("High-risk · Found in logins · Possible personal data");
    expect(describeRegisterView(view, "da")).toBe("Højrisiko · Fundet i log-ins · Mulige persondata");
    expect(describeRegisterView(REGISTER_DEFAULT, "da")).toBe("Alle risikoklasser");
  });
});

describe("exports", () => {
  it("writes CSV that Excel reads, with quotes where needed", () => {
    const csv = toCsv(["Name", "Note"], [["ChatGPT", 'Says "hi", often']]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Says ""hi"", often"');
  });

  it("escapes text in the email table", () => {
    const html = toEmailHtml({ title: "<b>x</b>", subtitle: "", summary: "", link: "https://x", header: ["A"], rows: [["<script>"]] });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("writes the email footer in the reader's language", () => {
    const opts = { title: "x", subtitle: "", summary: "", link: "https://x", header: ["A"], rows: [["b"]] };
    expect(toEmailHtml(opts)).toContain("Open the live view in Bacon");
    expect(toEmailHtml({ ...opts, locale: "da" })).toContain("Åbn live-visningen i Bacon");
    expect(toEmailText({ ...opts, locale: "da" })).toContain("Live-visning: https://x");
  });
});

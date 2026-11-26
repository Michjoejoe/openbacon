// A list of companies from a spreadsheet, a CSV file or pasted cells, as rows that can be checked
// before anything is created. Pure, so the browser and the server apply the same rules.

import type { NewCompany } from "./types";

export const MAX_IMPORT_ROWS = 200;
export const MAX_IMPORT_BYTES = 2_000_000;
/** Companies per call, so a long list never runs into a time limit. */
export const IMPORT_BATCH = 5;

export type Problem = "noName" | "noEmail" | "badEmail" | "duplicate" | "exists";
export type ImportRow = { line: number; company: NewCompany; problem: Problem | null };
export type ImportResult = { rows: ImportRow[]; unused: string[]; truncated: boolean };

/** Rows from text: tab, semicolon or comma, with quoted cells. Pasting from a spreadsheet gives tabs. */
export function parseDelimited(input: string): string[][] {
  const text = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const first = text.slice(0, text.indexOf("\n") < 0 ? undefined : text.indexOf("\n")).replace(/"[^"]*"/g, "");
  const count = (d: string) => first.split(d).length - 1;
  const delimiter = ["\t", ";", ","].reduce((best, d) => (count(d) > count(best) ? d : best));

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (ch === delimiter) endCell();
    else if (ch === "\n") endRow();
    else cell += ch;
  }
  if (cell || row.length) endRow();
  return rows;
}

type Field = keyof NewCompany;
export const IMPORT_FIELDS: Field[] = ["name", "contactName", "contactEmail", "cohort", "track"];

const ALIASES: Record<Field, string[]> = {
  name: ["virksomhed", "virksomhedsnavn", "firma", "firmanavn", "navn", "company", "company name", "organisation", "organization", "name"],
  contactName: ["kontakt", "kontaktperson", "kontaktnavn", "ambassadør", "ai-ambassadør", "contact", "contact name", "contact person", "ambassador"],
  contactEmail: ["mail", "e-mail", "email", "mailadresse", "kontaktmail", "kontakt mail", "e-mailadresse", "email address", "contact email"],
  cohort: ["hold", "gruppe", "team", "cohort", "group"],
  track: ["niveau", "spor", "level", "track"],
};
const heading = (s: string) => s.toLowerCase().replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
const fieldOf = (s: string): Field | null => IMPORT_FIELDS.find((f) => ALIASES[f].includes(heading(s))) ?? null;

const flat = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** A company cut to the limits the database also keeps. */
export function cleanCompany(raw: Partial<Record<Field, unknown>>): NewCompany {
  return { name: flat(raw.name, 120), contactName: flat(raw.contactName, 120), contactEmail: flat(raw.contactEmail, 200).toLowerCase(), cohort: flat(raw.cohort, 60), track: flat(raw.track, 40) };
}

export const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** One address. The contact's email decides who can use the company's invitation. */
export const validEmail = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);

/**
 * Checks a list against the companies already in the programme. The columns are found by their
 * headings; a list without headings is read in the template's order.
 */
export function readCompanies(table: string[][], existing: string[]): ImportResult {
  const start = table.findIndex((r) => r.some((c) => c));
  if (start < 0) return { rows: [], unused: [], truncated: false };
  const mapped = table[start].map(fieldOf);
  // A heading row names the company column; otherwise the first row is a company.
  const hasHeadings = mapped.includes("name");
  const columns: (Field | null)[] = hasHeadings ? mapped.map((f, i) => (f && mapped.indexOf(f) === i ? f : null)) : IMPORT_FIELDS;
  const unused = hasHeadings ? table[start].filter((h, i) => h && !columns[i]) : [];

  const taken = new Set(existing.map(nameKey));
  const seen = new Set<string>();
  const rows: ImportRow[] = [];
  let truncated = false;
  for (let i = start + (hasHeadings ? 1 : 0); i < table.length; i++) {
    const raw: Partial<Record<Field, string>> = {};
    columns.forEach((f, c) => {
      if (f) raw[f] = table[i][c] ?? "";
    });
    const company = cleanCompany(raw);
    if (!Object.values(company).some(Boolean)) continue;
    if (rows.length >= MAX_IMPORT_ROWS) {
      truncated = true;
      break;
    }
    const key = nameKey(company.name);
    const problem: Problem | null = !company.name ? "noName" : taken.has(key) ? "exists" : seen.has(key) ? "duplicate" : !company.contactEmail ? "noEmail" : !validEmail(company.contactEmail) ? "badEmail" : null;
    // Only a row that will be imported takes the name, so a fixed copy further down still counts.
    if (!problem) seen.add(key);
    rows.push({ line: i + 1, company, problem });
  }
  return { rows, unused, truncated };
}

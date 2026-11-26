import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { columnName, xlsx } from "./xlsx";

// Reads a stored zip back into its files, so the test checks what a spreadsheet app would see.
function unzip(bytes: Uint8Array): Record<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files: Record<string, string> = {};
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const method = view.getUint16(at + 8, true);
    const size = view.getUint32(at + 18, true);
    const nameLength = view.getUint16(at + 26, true);
    const extra = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.slice(at + 30, at + 30 + nameLength));
    const start = at + 30 + nameLength + extra;
    const data = bytes.slice(start, start + size);
    files[name] = new TextDecoder().decode(method === 8 ? inflateRawSync(data) : data);
    at = start + size;
  }
  return files;
}

describe("xlsx", () => {
  it("names columns like Excel", () => {
    expect([0, 25, 26, 27, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]);
  });

  it("writes one worksheet per sheet, with a bold, frozen header", () => {
    const files = unzip(xlsx([{ name: "Overview", rows: [["Name", "Hours"], ["Fjordhotel", 4.5]] }, { name: "Tools", rows: [["Tool"]] }]));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["[Content_Types].xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml", "xl/styles.xml"]));
    expect(files["xl/workbook.xml"]).toContain('name="Overview"');
    const sheet = files["xl/worksheets/sheet1.xml"];
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">Name</t></is></c>');
    expect(sheet).toContain('<c r="B2"><v>4.5</v></c>');
    expect(sheet).toContain('state="frozen"');
  });

  it("escapes text and keeps formulas as plain text", () => {
    const sheet = unzip(xlsx([{ name: "S", rows: [["<b>&\"", "=HYPERLINK(\"x\")"]] }]))["xl/worksheets/sheet1.xml"];
    expect(sheet).toContain("&lt;b&gt;&amp;&quot;");
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).not.toContain("<f>");
  });

  it("makes sheet names valid and unique", () => {
    const book = unzip(xlsx([{ name: "A/B: weekly?", rows: [] }, { name: "a/b: weekly?", rows: [] }, { name: "x".repeat(40), rows: [] }]))["xl/workbook.xml"];
    expect(book).toContain('name="A B  weekly"');
    expect(book).toContain('name="a b  weekly 2"');
    expect(book).toContain(`name="${"x".repeat(31)}"`);
  });
});

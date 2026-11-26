// A small .xlsx reader for importing lists: the first sheet as rows of text. No dependency: an
// .xlsx file is a zip of XML files, and browsers and Node can inflate on their own. The file comes
// from a person, so sizes are capped and nothing in it is ever evaluated.

export class XlsxError extends Error {}

const MAX_PART_BYTES = 20_000_000;
const MAX_ROWS = 2_000;
const MAX_COLUMNS = 60;
const dec = new TextDecoder();

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    // A tiny file can unpack to gigabytes: stop long before that.
    if (size > MAX_PART_BYTES) {
      await reader.cancel();
      throw new XlsxError("too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

type Entry = { method: number; size: number; offset: number };

function entries(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new XlsxError("not a workbook");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const out = new Map<string, Entry>();
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw new XlsxError("not a workbook");
    const nameLength = view.getUint16(at + 28, true);
    out.set(dec.decode(bytes.subarray(at + 46, at + 46 + nameLength)), { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return out;
}

async function part(bytes: Uint8Array, files: Map<string, Entry>, name: string): Promise<string | null> {
  const e = files.get(name);
  if (!e) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (e.offset + 30 > bytes.length || view.getUint32(e.offset, true) !== 0x04034b50) throw new XlsxError("not a workbook");
  const start = e.offset + 30 + view.getUint16(e.offset + 26, true) + view.getUint16(e.offset + 28, true);
  const data = bytes.subarray(start, start + e.size);
  if (e.method === 0) return dec.decode(data);
  if (e.method === 8) return dec.decode(await inflate(data));
  throw new XlsxError("not a workbook");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, num, name) => {
    if (name) return ENTITIES[name] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(num);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

/** The text of an element's <t> runs, without phonetic hints. */
const runs = (s: string) => [...s.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => unescape(m[1])).join("");

const attr = (tag: string, name: string) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? null;

function columnIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)?.[0] ?? "") n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

async function firstSheet(bytes: Uint8Array, files: Map<string, Entry>): Promise<string | null> {
  const [book, rels] = [await part(bytes, files, "xl/workbook.xml"), await part(bytes, files, "xl/_rels/workbook.xml.rels")];
  const id = book?.match(/<(?:\w+:)?sheet\s[^>]*>/)?.[0];
  const rid = id ? attr(id, "\\w+:id") : null;
  const rel = rid ? [...(rels ?? "").matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].find((m) => attr(m[0], "Id") === rid)?.[0] : null;
  const target = rel ? attr(rel, "Target") : null;
  const name = target ? (target.startsWith("/") ? target.slice(1) : `xl/${target}`) : "xl/worksheets/sheet1.xml";
  return part(bytes, files, name);
}

/** The first sheet as rows of trimmed text. Throws XlsxError when it is not a readable workbook. */
export async function readXlsx(bytes: Uint8Array): Promise<string[][]> {
  let files: Map<string, Entry>;
  let sheet: string | null;
  let strings: string[];
  try {
    files = entries(bytes);
    sheet = await firstSheet(bytes, files);
    const shared = await part(bytes, files, "xl/sharedStrings.xml");
    strings = shared ? [...shared.matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => runs(m[1] ?? "")) : [];
  } catch (e) {
    throw e instanceof XlsxError ? e : new XlsxError("not a workbook");
  }
  if (sheet === null) throw new XlsxError("not a workbook");

  const rows: string[][] = [];
  for (const row of sheet.matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    if (rows.length >= MAX_ROWS) break;
    const cells: string[] = [];
    let next = 0;
    for (const c of (row[1] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = attr(c[1], "r");
      const at = ref ? columnIndex(ref) : next;
      next = at + 1;
      if (at < 0 || at >= MAX_COLUMNS) continue;
      const type = attr(c[1], "t");
      const body = c[2] ?? "";
      const v = unescape(body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? "");
      cells[at] = (type === "s" ? (strings[Number(v)] ?? "") : type === "inlineStr" ? runs(body) : type === "e" ? "" : v).trim();
    }
    rows.push(Array.from(cells, (x) => x ?? ""));
  }
  return rows;
}

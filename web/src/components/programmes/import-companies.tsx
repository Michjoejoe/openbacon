"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { importCompaniesAction } from "@/app/(app)/programmes/actions";
import { useT } from "@/lib/i18n/client";
import { IMPORT_BATCH, IMPORT_FIELDS, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, parseDelimited, readCompanies, type ImportResult } from "@/lib/programmes/import";
import { xlsx } from "@/lib/xlsx";
import { readXlsx } from "@/lib/xlsx-read";
import { Badge, Button, Card, Chip, Textarea } from "../ui";
import { download } from "./download";
import { AddCompanyForm } from "./programme-actions";

const PREVIEW = 12;

/** Excel on Windows still saves CSV in Windows-1252; a file that isn't valid UTF-8 is read as that. */
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Adding companies: a whole list from Excel, CSV or pasted cells, or one at a time. */
export function AddCompanies({ programmeId, existing }: { programmeId: string; existing: string[] }) {
  const f = useT().programmes.flow;
  const [tab, setTab] = useState<"import" | "one">("import");
  return (
    <Card as="section" aria-labelledby="add-title" className="flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="add-title" className="text-card-title text-ink-strong">
          {f.addTitle}
        </h2>
        <p className="text-meta text-ink-subtle">{f.addHelp}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip on={tab === "import"} onClick={() => setTab("import")}>
          {f.tabImport}
        </Chip>
        <Chip on={tab === "one"} onClick={() => setTab("one")}>
          {f.tabOne}
        </Chip>
      </div>
      {tab === "import" ? <ImportList programmeId={programmeId} existing={existing} /> : <AddCompanyForm programmeId={programmeId} />}
    </Card>
  );
}

function ImportList({ programmeId, existing }: { programmeId: string; existing: string[] }) {
  const t = useT().programmes;
  const m = t.flow.import;
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [list, setList] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<{ n: number; of: number } | null>(null);
  const [report, setReport] = useState<{ lines: string[]; failed: boolean } | null>(null);

  const ready = list?.rows.filter((r) => !r.problem) ?? [];
  const bad = list?.rows.filter((r) => r.problem) ?? [];

  function show(table: string[][]) {
    const result = readCompanies(table, existing);
    setReport(null);
    if (!result.rows.length) {
      setList(null);
      return setError(m.empty);
    }
    setError(null);
    setList(result);
  }

  async function choose(file: File) {
    setList(null);
    setReport(null);
    if (file.size > MAX_IMPORT_BYTES) return setError(m.tooLarge);
    const bytes = new Uint8Array(await file.arrayBuffer());
    // The old .xls format is a different kind of file (OLE), whatever it is named.
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return setError(m.oldExcel);
    try {
      const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
      show(isZip ? await readXlsx(bytes) : parseDelimited(decode(bytes)));
    } catch {
      setError(m.unreadable);
    }
  }

  async function run() {
    const companies = ready.map((r) => r.company);
    const total = { added: 0, skipped: 0, ownEmail: [] as string[], failed: [] as string[] };
    let stopped = false;
    setReport(null);
    setRunning({ n: 0, of: companies.length });
    for (let i = 0; i < companies.length; i += IMPORT_BATCH) {
      const r = await importCompaniesAction(programmeId, companies.slice(i, i + IMPORT_BATCH)).catch(() => null);
      if (!r?.ok) {
        stopped = true;
        break;
      }
      total.added += r.added.length;
      total.skipped += r.skipped.length;
      total.ownEmail.push(...r.ownEmail);
      total.failed.push(...r.failed);
      setRunning({ n: Math.min(i + IMPORT_BATCH, companies.length), of: companies.length });
      // Nothing in the batch got in: something is wrong, so don't try the other hundred.
      if (r.failed.length === IMPORT_BATCH) {
        stopped = true;
        break;
      }
    }
    setRunning(null);
    setReport({
      failed: stopped || total.failed.length + total.ownEmail.length > 0,
      lines: [m.doneAdded(total.added), total.skipped ? m.doneSkipped(total.skipped) : "", total.ownEmail.length ? m.doneOwnEmail(total.ownEmail.join(", ")) : "", total.failed.length ? m.doneFailed(total.failed.join(", ")) : "", stopped ? m.stopped : ""].filter(Boolean),
    });
    if (!stopped) {
      setList(null);
      setText("");
    }
    router.refresh();
  }

  function clear() {
    setList(null);
    setText("");
    setError(null);
    setReport(null);
    if (input.current) input.current.value = "";
  }

  const columns = IMPORT_FIELDS.map((k) => m.columns[k]);

  return (
    <div className="flex flex-col gap-4">
      {!list && (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <input
                ref={input}
                id={`${id}-file`}
                type="file"
                accept=".xlsx,.csv,.txt,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void choose(file);
                  // Choosing the same file again after fixing it must read it again.
                  e.target.value = "";
                }}
              />
              <Button onClick={() => input.current?.click()}>{m.file}</Button>
              <Button variant="secondary" onClick={() => download(xlsx([{ name: m.sheet, rows: [columns] }]), m.templateName)}>
                {m.template}
              </Button>
            </div>
            <p className="text-meta text-ink-subtle">{m.fileHelp}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-paste`} className="text-small font-medium text-ink-strong">
              {m.paste}
            </label>
            <Textarea
              id={`${id}-paste`}
              rows={4}
              value={text}
              placeholder={m.pastePlaceholder}
              onChange={(e) => setText(e.target.value)}
              onPaste={(e) => {
                // Pasting cells goes straight to the preview.
                const pasted = e.clipboardData.getData("text/plain");
                if (pasted.includes("\n") || pasted.includes("\t")) {
                  e.preventDefault();
                  setText(pasted);
                  show(parseDelimited(pasted));
                }
              }}
              onBlur={() => text.trim() && show(parseDelimited(text))}
            />
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="text-small text-signal-danger">
          {error}
        </p>
      )}

      {list && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 text-small">
            <span className="font-medium text-ink-strong">{m.found(ready.length)}</span>
            {bad.length > 0 && <span className="text-ink-muted">{m.withProblems(bad.length)}</span>}
            {list.unused.length > 0 && <span className="text-ink-muted">{m.unused(list.unused.join(", "))}</span>}
            {list.truncated && <span className="text-ink">{m.truncated(MAX_IMPORT_ROWS)}</span>}
          </div>
          <div className="overflow-x-auto rounded-xl shadow-ring-1">
            <table className="w-full min-w-[720px] text-left text-small">
              <thead className="text-meta text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="px-3 py-2 font-medium">{m.line}</th>
                  {columns.map((c) => (
                    <th key={c} scope="col" className="px-3 py-2 font-medium">
                      {c}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 font-medium">{m.status}</th>
                </tr>
              </thead>
              <tbody>
                {/* Problems first: they are what someone has to look at. */}
                {[...bad, ...ready].slice(0, Math.max(PREVIEW, bad.length)).map((r) => (
                  <tr key={r.line} className="h-9 border-b border-line last:border-b-0">
                    <td className="px-3 tabular-nums text-ink-subtle">{r.line}</td>
                    {IMPORT_FIELDS.map((k) => (
                      <td key={k} className="max-w-[200px] truncate px-3 text-ink">
                        {r.company[k] || "–"}
                      </td>
                    ))}
                    <td className="px-3">
                      <Badge size="sm" tone={r.problem ? "warn" : "neutral"}>
                        {r.problem ? m.problems[r.problem] : m.ok}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.rows.length > Math.max(PREVIEW, bad.length) && <p className="text-meta text-ink-subtle">{m.moreRows(list.rows.length - Math.max(PREVIEW, bad.length))}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!!running || ready.length === 0} onClick={run}>
              {running ? m.running(running.n, running.of) : m.run(ready.length)}
            </Button>
            <Button variant="ghost" disabled={!!running} onClick={clear}>
              {m.clear}
            </Button>
          </div>
        </div>
      )}

      {report && (
        <div role={report.failed ? "alert" : "status"} className="flex flex-col gap-0.5 text-small text-ink">
          {report.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}
    </div>
  );
}

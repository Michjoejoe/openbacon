"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useT } from "@/lib/i18n/client";
import { toCsv, toEmailHtml, toEmailText } from "@/lib/views";
import { useDismiss } from "../use-dismiss";

/**
 * Older way of copying, for browsers or company policies that block the clipboard API.
 * Copies rich HTML when given, so the table still pastes formatted.
 */
function legacyCopy(text: string, html?: string): boolean {
  const el = document.createElement("div");
  el.contentEditable = "true";
  el.style.position = "fixed";
  el.style.left = "-9999px";
  if (html) el.innerHTML = html;
  else el.textContent = text;
  document.body.appendChild(el);
  const range = document.createRange();
  range.selectNodeContents(el);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  selection?.removeAllRanges();
  el.remove();
  return ok;
}

export type ShareContent = {
  // e.g. "/share/ideas?status=new"
  livePath: string;
  title: string;
  subtitle: string;
  summary: string;
  // A table to copy and download. Leave out for single items, and give email instead.
  header?: string[];
  rows?: (string | number)[][];
  fileName?: string;
  // Builds the email copy from the live link.
  email?: (link: string) => { html: string; text: string };
};

/**
 * Everything the AI lead needs to send a view on: a live link, a formatted copy for
 * email or Teams, and a CSV. All built from the same filtered rows the page shows.
 */
export function ShareMenu({ content }: { content: ShareContent }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const t = useT().share;
  const locale = useLocale();

  useDismiss(ref, open, () => setOpen(false));

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 2500);
    return () => clearTimeout(t);
  }, [status]);

  const liveUrl = () => new URL(content.livePath, window.location.origin).toString();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(liveUrl());
      setStatus(t.linkCopied);
    } catch {
      setStatus(legacyCopy(liveUrl()) ? t.linkCopied : t.linkFailed);
    }
    setOpen(false);
  }

  async function copyForEmail() {
    const data = { ...content, header: content.header ?? [], rows: content.rows ?? [], link: liveUrl(), locale };
    const custom = content.email?.(data.link);
    const html = custom?.html ?? toEmailHtml(data);
    const text = custom?.text ?? toEmailText(data);
    try {
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setStatus(t.copied);
    } catch {
      setStatus(legacyCopy(text, html) ? t.copied : t.copyFailed);
    }
    setOpen(false);
  }

  function downloadCsv() {
    if (!content.header || !content.rows) return;
    const blob = new Blob([toCsv(content.header, content.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${content.fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(t.csvDownloaded);
    setOpen(false);
  }

  const item = "flex min-h-control w-full cursor-pointer items-start gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-200";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-control cursor-pointer items-center gap-2 rounded-md bg-primary px-3.5 text-small font-medium text-primary-ink lg:min-h-9 hover:bg-primary-hover"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
        </svg>
        {t.share}
      </button>

      {open && (
        <div
          id={id}
          className="fixed inset-x-4 z-30 mt-2 rounded-lg lg:absolute lg:inset-x-auto lg:right-0 lg:top-full lg:w-[300px] border border-line bg-surface-100 p-2 shadow-float"
        >
          <button type="button" onClick={copyLink} className={item}>
            <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
            <span className="flex flex-col">
              <b className="text-small">{t.copyLink}</b>
              <span className="text-caption text-ink-muted">{t.copyLinkHint}</span>
            </span>
          </button>
          <a href={content.livePath} target="_blank" rel="noopener" className={`${item} no-underline`} onClick={() => setOpen(false)}>
            <Icon d="M7 17L17 7M9 7h8v8" />
            <span className="flex flex-col text-ink">
              <b className="text-small">{t.openLive}</b>
              <span className="text-caption text-ink-muted">{t.openLiveHint}</span>
            </span>
          </a>
          <button type="button" onClick={copyForEmail} className={item}>
            <Icon d="M4 6h16v12H4zM4 7l8 6 8-6" />
            <span className="flex flex-col">
              <b className="text-small">{t.copyEmail}</b>
              <span className="text-caption text-ink-muted">{content.rows ? t.copyEmailTable : t.copyEmailSummary}</span>
            </span>
          </button>
          {content.rows && (
          <button type="button" onClick={downloadCsv} className={item}>
            <Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            <span className="flex flex-col">
              <b className="text-small">{t.downloadCsv}</b>
              <span className="text-caption text-ink-muted">{t.downloadCsvHint}</span>
            </span>
          </button>
          )}
          <p className="border-t border-line px-3 pb-1 pt-2.5 text-caption leading-snug text-ink-muted">
            {t.anyone}
          </p>
        </div>
      )}

      <span role="status" aria-live="polite" className={status ? "absolute right-0 top-full z-30 mt-2 whitespace-nowrap rounded-pill bg-primary px-4 py-2 text-meta font-medium text-primary-ink" : "sr-only"}>
        {status}
      </span>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
      <path d={d} />
    </svg>
  );
}

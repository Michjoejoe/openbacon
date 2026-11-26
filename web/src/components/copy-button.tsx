"use client";

import { useEffect, useState } from "react";

// Some browsers and embedded views block the clipboard API, so an older way is the fallback.
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  }
}

/** A clear copy action that turns into a check mark once it has worked. Quiet when it repeats on every row. */
export function CopyButton({ text, label, copiedLabel, failedLabel, className = "", quiet = false }: { text: string; label: string; copiedLabel: string; failedLabel: string; className?: string; quiet?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      onClick={async () => setState((await copyText(text)) ? "copied" : "failed")}
      className={`inline-flex min-h-control flex-none cursor-pointer items-center justify-center gap-2 rounded-md px-3.5 text-small font-medium transition-colors lg:min-h-9 ${
        quiet ? "border border-line-control bg-transparent text-ink hover:bg-fill-hover" : state === "copied" ? "bg-primary text-primary-ink" : "bg-primary text-primary-ink hover:bg-primary-hover"
      } ${className}`}
    >
      {state === "copied" ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="11" height="11" rx="2.5" />
          <path d="M5 15V6a2 2 0 0 1 2-2h9" />
        </svg>
      )}
      <span role="status">{state === "copied" ? copiedLabel : state === "failed" ? failedLabel : label}</span>
    </button>
  );
}

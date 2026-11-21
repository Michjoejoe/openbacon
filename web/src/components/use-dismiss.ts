"use client";

import { useEffect, type RefObject } from "react";

/** Closes a menu or popover on Escape or a click outside it. Only listens while it is open. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
    // close is a setter or a fresh lambda; re-subscribing on open is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

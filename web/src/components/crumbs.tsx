"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Crumb } from "@/lib/nav";

// Detail pages know their own names (a programme, a company); the top bar only knows the URL.
// A page hands its names to the top bar through this context, and they clear when it leaves.

type Ctx = { crumbs: Crumb[] | null; set: (c: Crumb[] | null) => void };
const CrumbsContext = createContext<Ctx>({ crumbs: null, set: () => {} });

export function CrumbsProvider({ children }: { children: ReactNode }) {
  const [crumbs, set] = useState<Crumb[] | null>(null);
  return <CrumbsContext.Provider value={{ crumbs, set }}>{children}</CrumbsContext.Provider>;
}

/** The crumbs below the menu item, last one is the current page. Renders nothing. */
export function SetCrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const { set } = useContext(CrumbsContext);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[]);
    return () => set(null);
  }, [key, set]);
  return null;
}

export const usePageCrumbs = () => useContext(CrumbsContext).crumbs;

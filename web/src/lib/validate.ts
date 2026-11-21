// Small checks for values that arrive from a browser, in routes and server actions.

export const MAX_DEPARTMENTS = 50;

/** A department's headcount: a whole number of people, or null when unknown. */
export const headcount = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100_000 ? v : null);

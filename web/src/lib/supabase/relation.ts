// Supabase returns an embedded relation as an object or a one-item array, depending on how
// it reads the foreign key. Callers only ever want the one row.
export function one<T>(rel: T | T[] | null | undefined): T | null {
  return (Array.isArray(rel) ? rel[0] : rel) ?? null;
}

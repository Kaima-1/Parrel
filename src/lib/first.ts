/** Supabase returns a joined row as a one item array (or as the row itself). Take the row. */
export function first<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

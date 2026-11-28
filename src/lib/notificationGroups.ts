/** Joins likes and reposts of the same post into one row, so ten likes do not take ten lines. Other kinds stay as they are. */
export function groupNotifications<T extends { id: any; type: string; post_id?: string | null; was_unread?: boolean }>(rows: T[]): (T & { members: T[] })[] {
  const out: (T & { members: T[] })[] = [];
  const byKey = new Map<string, T & { members: T[] }>();
  for (const row of rows) {
    const groupable = (row.type === "like" || row.type === "repost") && !!row.post_id;
    const key = groupable ? `${row.type}:${row.post_id}` : "";
    const existing = key ? byKey.get(key) : undefined;
    if (existing) {
      existing.members.push(row);
      if (row.was_unread) existing.was_unread = true;
      continue;
    }
    const group = { ...row, members: [row] };
    out.push(group);
    if (key) byKey.set(key, group);
  }
  return out;
}

/** Remembers profiles already opened, so going back to a profile draws at once with the last known name and picture while fresh data loads in the background. */
const mem = new Map<string, any>();
const KEY = "parrel:profiles";

function readAll(): Record<string, any> {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

export function cachedProfile(id?: string | null): any | null {
  if (!id) return null;
  if (mem.has(id)) return mem.get(id);
  if (typeof sessionStorage === "undefined") return null;
  const hit = readAll()[id] || null;
  if (hit) mem.set(id, hit);
  return hit;
}

export function cacheProfile(p: any) {
  if (!p?.id) return;
  mem.set(p.id, p);
  try {
    const all = readAll();
    const ids = Object.keys(all);
    if (ids.length >= 30 && !all[p.id]) delete all[ids[0]];
    all[p.id] = p;
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage full or blocked */ }
}

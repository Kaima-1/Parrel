// Remembers the last result of a page's data so a page draws at once with what it knew last time and fresh data
// replaces it quietly in the background.
//  1. Memory: instant while the app is open.
//  2. This device (localStorage): kept between visits, so opening the app after a restart is not an empty screen.
// Entries expire after a week, one entry is capped in size, and the whole store is trimmed oldest first when the device is short on space.
const mem = new Map<string, unknown>();
const PREFIX = "parrel:c:";
const OWNER = "parrel:c-owner";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRY = 350_000;
const MAX_TOTAL = 3_500_000;
const hasLS = () => { try { return typeof localStorage !== "undefined"; } catch { return false; } };

// Keys that hold one person's private lists are saved on the device only for the signed in person
type Stored = { t: number; v: unknown };
const pending = new Map<string, unknown>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function trimStore() {
  if (!hasLS()) return;
  try {
    const rows: { k: string; t: number; n: number }[] = [];
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const raw = localStorage.getItem(k) || "";
      let t = 0;
      try { t = (JSON.parse(raw) as Stored).t || 0; } catch { /* broken entry */ }
      rows.push({ k, t, n: raw.length });
      total += raw.length;
    }
    if (total <= MAX_TOTAL) return;
    rows.sort((a, b) => a.t - b.t);
    for (const r of rows) {
      if (total <= MAX_TOTAL * 0.7) break;
      localStorage.removeItem(r.k);
      total -= r.n;
    }
  } catch { /* ignore */ }
}

function flush() {
  flushTimer = null;
  if (!hasLS()) { pending.clear(); return; }
  pending.forEach((value, key) => {
    try {
      const raw = JSON.stringify({ t: Date.now(), v: value } satisfies Stored);
      if (raw.length > MAX_ENTRY) { localStorage.removeItem(PREFIX + key); return; }
      try { localStorage.setItem(PREFIX + key, raw); }
      catch { trimStore(); try { localStorage.setItem(PREFIX + key, raw); } catch { /* still full */ } }
    } catch { /* not serialisable */ }
  });
  pending.clear();
  trimStore();
}

function schedule() {
  if (flushTimer || typeof window === "undefined") return;
  flushTimer = setTimeout(() => {
    if ("requestIdleCallback" in window) (window as any).requestIdleCallback(flush, { timeout: 1500 }); else flush();
  }, 500);
}

export const getCache = <T,>(key: string): T | undefined => {
  if (mem.has(key)) return mem.get(key) as T;
  if (!hasLS()) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as Stored;
    if (!s || Date.now() - s.t > MAX_AGE) { localStorage.removeItem(PREFIX + key); return undefined; }
    mem.set(key, s.v);
    return s.v as T;
  } catch { return undefined; }
};

export const setCache = (key: string, value: unknown) => {
  mem.set(key, value);
  pending.set(key, value);
  schedule();
};

export const clearCache = (key?: string) => {
  if (key) { mem.delete(key); pending.delete(key); if (hasLS()) try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ } return; }
  mem.clear();
  pending.clear();
  if (!hasLS()) return;
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX)) drop.push(k); }
    drop.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
};

/** Clears every saved list for keys that start with a word, for example "msgs:" */
export const clearCachePrefix = (prefix: string) => {
  Array.from(mem.keys()).filter((k) => k.startsWith(prefix)).forEach((k) => mem.delete(k));
  if (!hasLS()) return;
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX + prefix)) drop.push(k); }
    drop.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
};

/** Called once the signed in person is known. If the saved lists belong to someone else, they are wiped so nobody sees another account's data. */
export const bindCacheUser = (uid: string) => {
  if (!hasLS()) return;
  try {
    const owner = localStorage.getItem(OWNER);
    if (owner && owner !== uid) clearCache();
    localStorage.setItem(OWNER, uid);
  } catch { /* ignore */ }
};

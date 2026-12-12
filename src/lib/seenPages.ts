import { readJson, writeJson } from "@/lib/storage";

// Remembers which pages have been loaded in this browser session.
// A warm page may hide its skeleton for the first 1.5 seconds only.
// After that, or when offline, the skeleton must show.
const KEY = "parrel:seen-pages";
const WARM_MS = 1500;

const read = (): Record<string, number> => readJson("session", KEY, {});
const norm = (path: string) => (path.split("?")[0].replace(/\/+$/, "") || "/");

export function hasSeenPage(path: string): boolean {
  const at = read()[norm(path)];
  return !!at && Date.now() - at < WARM_MS;
}

export function markPageSeen(path: string) {
  const all = read();
  const now = Date.now();
  all[norm(path)] = now;
  // Keep the list short: drop anything older than the time frame
  for (const k of Object.keys(all)) if (now - all[k] > WARM_MS) delete all[k];
  writeJson("session", KEY, all);
}

/** Forgets a page immediately, so the next visit shows its skeleton instead of a warm screen. */
export function clearPageSeen(path: string) {
  const all = read();
  delete all[norm(path)];
  writeJson("session", KEY, all);
}

// Remembers which pages have been loaded in this browser session.
// A warm page may hide its skeleton for the first 1.5 seconds only.
// After that, or when offline, the skeleton must show.
const KEY = "parrel:seen-pages";
const WARM_MS = 1500;

const read = (): Record<string, number> => {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; }
};

const norm = (path: string) => (path.split("?")[0].replace(/\/+$/, "") || "/");

export function hasSeenPage(path: string): boolean {
  if (typeof window === "undefined") return false;
  const at = read()[norm(path)];
  return !!at && Date.now() - at < WARM_MS;
}

export function markPageSeen(path: string) {
  if (typeof window === "undefined") return;
  try {
    const all = read();
    const now = Date.now();
    all[norm(path)] = now;
    // Keep the list short: drop anything older than the time frame
    for (const k of Object.keys(all)) if (now - all[k] > WARM_MS) delete all[k];
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage unavailable: skeletons simply keep showing */ }
}

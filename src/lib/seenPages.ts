// Remembers which pages have already finished loading in this browser session. A page seen within the last
// WARM_MINUTES shows no loading skeleton when you come back to it: its content is cached and fills in quietly.
const KEY = "parrel:seen-pages";
const WARM_MS = 30 * 60 * 1000;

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

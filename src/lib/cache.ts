// Remembers the last result of a page's data in memory, so going back to a page shows it at once
// and fresh data replaces it quietly in the background. Cleared when the tab is closed or refreshed.
const store = new Map<string, unknown>();
export const getCache = <T,>(key: string): T | undefined => store.get(key) as T | undefined;
export const setCache = (key: string, value: unknown) => { store.set(key, value); };
export const clearCache = (key?: string) => { if (key) store.delete(key); else store.clear(); };

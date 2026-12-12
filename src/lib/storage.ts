export type StorageKind = "local" | "session";

function store(kind: StorageKind): Storage | null {
  const globals = globalThis as typeof globalThis & { localStorage?: Storage; sessionStorage?: Storage };
  try {
    return (kind === "local" ? globals.localStorage : globals.sessionStorage) ?? null;
  } catch {
    return null;
  }
}

/** Reads JSON from browser storage. A missing key, blocked storage or broken JSON returns the fallback. */
export function readJson<T>(kind: StorageKind, key: string, fallback: T): T {
  const storage = store(kind);
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Writes JSON to browser storage. Returns false when storage is unavailable or full. */
export function writeJson(kind: StorageKind, key: string, value: unknown): boolean {
  const storage = store(kind);
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

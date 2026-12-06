import { getCache, setCache } from "@/lib/cache";
/** Remembers profiles already opened, kept on the device, so a profile draws at once with the last known name and picture while fresh data loads in the background. */
const key = (id: string) => `profile:${id}`;
export function cachedProfile(id?: string | null): any | null {
  if (!id) return null;
  return getCache<any>(key(id)) ?? null;
}
export function cacheProfile(p: any) {
  if (!p?.id) return;
  setCache(key(p.id), p);
}

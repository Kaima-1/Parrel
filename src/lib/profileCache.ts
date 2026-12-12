import { getCache, setCache } from "@/lib/cache";
import type { Profile } from "@/types/entities";
/** Remembers profiles already opened, kept on the device, so a profile draws at once with the last known name and picture while fresh data loads in the background. */
const key = (id: string) => `profile:${id}`;
export function cachedProfile(id?: string | null): Profile | null {
  if (!id) return null;
  return getCache<Profile>(key(id)) ?? null;
}
export function cacheProfile(p: Profile | null | undefined) {
  if (!p?.id) return;
  setCache(key(p.id), p);
}

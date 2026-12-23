"use client";

/**
 * The service worker (public/sw.js) is now the only picture cache: it keeps public uploads that the app may read over CORS.
 * These names stay so existing callers compile, but nothing here downloads, stores or swaps in a local copy any more.
 */

// The old blob store held chat media and videos: delete it once, in a browser only.
if (typeof window !== "undefined" && "caches" in window) void caches.delete("parrel-media-v1").catch(() => {});

/** The service worker serves the saved picture for the same link, so there is no separate local link. */
export const localSync: (url: string) => string | null = () => null;

/** The service worker serves the saved picture for the same link, so there is no separate local link. */
export const localAsync: (url: string) => Promise<string | null> = async () => null;

/** Nothing is downloaded here any more: the service worker stores public pictures as they pass through. */
export const keepMedia: (url: string, video?: boolean) => Promise<string | null> = async () => null;

/** The service worker stores pictures as they are seen, so there is nothing to warm. */
export const warmMedia: (urls: (string | null | undefined)[], isVideo?: (u: string) => boolean) => void = () => {};

/** The link to draw: the original one, now that the service worker answers it from its own cache. */
export const useLocalSrc: (
  url: string | null | undefined,
  opts?: { video?: boolean; save?: boolean }
) => { src: string | undefined; onLoaded: () => void } = (url) => ({ src: url ?? undefined, onLoaded: () => {} });

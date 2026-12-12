"use client";
import { useEffect, useRef, useState } from "react";
import { isVideoUrl } from "@/lib/mediaType";

/**
 * Keeps photos and videos on the device, so a second look is drawn at once and never downloaded again.
 *  1. Memory: an object URL for every file seen this session.
 *  2. Cache Storage: the file itself, kept between visits (up to MAX_FILES, oldest dropped first).
 * If the storage host does not allow reading the file from the app (CORS), or the browser has no Cache Storage, nothing breaks:
 * the original link is used and the browser's own cache still applies.
 */
const STORE = "parrel-media-v1";
const MAX_FILES = 400;
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_VIDEO = 40 * 1024 * 1024;

const mem = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();
const failed = new Set<string>();
const hasStore = () => typeof window !== "undefined" && "caches" in window;

const trim = async (cache: Cache) => {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_FILES) return;
    for (const k of keys.slice(0, keys.length - MAX_FILES)) await cache.delete(k);
  } catch { /* ignore */ }
};

/** A local link for the file when we already have it, otherwise null (instant when it is in memory) */
export function localSync(url: string): string | null {
  return mem.get(url) ?? null;
}

async function fromStore(url: string): Promise<string | null> {
  if (!hasStore()) return null;
  try {
    const cache = await caches.open(STORE);
    const hit = await cache.match(url);
    if (!hit) return null;
    const blob = await hit.blob();
    if (!blob.size) return null;
    const local = URL.createObjectURL(blob);
    mem.set(url, local);
    return local;
  } catch { return null; }
}

/** Looks in memory, then on the device. Never touches the network. */
export async function localAsync(url: string): Promise<string | null> {
  return mem.get(url) ?? (await fromStore(url));
}

/** Downloads the file once into the device cache. Safe to call many times. Resolves to the local link, or null when it cannot be kept. */
export function keepMedia(url: string, video = false): Promise<string | null> {
  if (!url || url.startsWith("blob:") || url.startsWith("data:") || failed.has(url)) return Promise.resolve(null);
  const have = mem.get(url);
  if (have) return Promise.resolve(have);
  // Videos are big: on a data saver or a slow connection they are left to the browser
  const conn = typeof navigator !== "undefined" ? (navigator as any).connection : null;
  if (video && conn && (conn.saveData || /(^|-)2g$|3g/.test(conn.effectiveType || ""))) return Promise.resolve(null);
  const running = inflight.get(url);
  if (running) return running;
  const job = (async () => {
    const stored = await fromStore(url);
    if (stored) return stored;
    try {
      const res = await fetch(url, { mode: "cors", credentials: "omit", cache: "force-cache" });
      if (!res.ok) throw new Error("bad status");
      const limit = video ? MAX_VIDEO : MAX_IMAGE;
      const size = Number(res.headers.get("content-length") || 0);
      if (size > limit) throw new Error("too big");
      const copy = res.clone();
      const blob = await res.blob();
      if (!blob.size || blob.size > limit) throw new Error("too big");
      if (hasStore()) {
        try { const cache = await caches.open(STORE); await cache.put(url, copy); trim(cache); } catch { /* storage full or blocked */ }
      }
      const local = URL.createObjectURL(blob);
      mem.set(url, local);
      return local;
    } catch {
      failed.add(url);
      return null;
    } finally {
      inflight.delete(url);
    }
  })();
  inflight.set(url, job);
  return job;
}

/** Warms the cache for files that are about to be needed (the next videos, the next photos). Runs when the browser is idle. */
export function warmMedia(urls: (string | null | undefined)[], isVideo: (u: string) => boolean = isVideoUrl) {
  const list = urls.filter(Boolean) as string[];
  const run = () => list.forEach((u) => { if (!isVideo(u) || (navigator as any).connection?.saveData !== true) keepMedia(u, isVideo(u)); });
  if (typeof window === "undefined") return;
  if ("requestIdleCallback" in window) (window as any).requestIdleCallback(run, { timeout: 1200 }); else setTimeout(run, 200);
}

/**
 * The link to put in an <img> or <video>. It is the original link on the first render (so nothing waits),
 * switches to the device copy as soon as one is found, and quietly saves the file after it has loaded.
 * The switch only happens before the file has started to draw, so there is no flicker.
 */
export function useLocalSrc(url: string | null | undefined, opts: { video?: boolean; save?: boolean } = {}) {
  const { video = false, save = true } = opts;
  const [src, setSrc] = useState<string | null | undefined>(() => (url ? localSync(url) ?? url : url));
  const loaded = useRef(false);
  useEffect(() => {
    loaded.current = false;
    if (!url) { setSrc(url); return; }
    const now = localSync(url);
    setSrc(now ?? url);
    if (now) return;
    let alive = true;
    localAsync(url).then((l) => { if (alive && l && !loaded.current) setSrc(l); });
    return () => { alive = false; };
  }, [url]);
  const onLoaded = () => {
    loaded.current = true;
    if (url && save && !localSync(url)) setTimeout(() => keepMedia(url, video), 400);
  };
  return { src: src ?? undefined, onLoaded };
}

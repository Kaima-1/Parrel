importScripts('/push-handler.js');
// Parrel service worker. It stores the offline page and the app's own files (scripts, styles, fonts, logos and icons)
// so the app opens quickly and works as an installed app. Pages and data are never stored, so people always see current orders and prices.
const OFFLINE = "/offline.html";
const CACHE = "parrel-offline-v2";
const STATIC = "parrel-static-v2";
const KEEP = [CACHE, STATIC, "parrel-media-v1", "parrel-open"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// The "new version" pill asks the waiting worker to take over, then reloads the page
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

const cacheFirst = async (req) => {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
};
const staleWhileRevalidate = async (req) => {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Built files have a new name whenever they change, so a saved copy is always right
  if (url.pathname.startsWith("/_next/static/")) { event.respondWith(cacheFirst(req)); return; }
  // Logos and icons change rarely: show the saved copy and refresh it in the background
  if (url.pathname.startsWith("/brand/") || url.pathname.startsWith("/icons/") || /\.(?:woff2?|ttf|otf)$/i.test(url.pathname)) { event.respondWith(staleWhileRevalidate(req)); }
});

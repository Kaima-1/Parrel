importScripts('/push-handler.js');
// Parrel service worker. It stores the offline page, the app's own files (scripts, styles, fonts, logos and icons) and the
// public pictures people upload, so the app opens quickly and works as an installed app. Pages and data are never stored,
// so people always see current orders and prices.
const OFFLINE = "/offline.html";
const CACHE = "parrel-offline-v2";
const STATIC = "parrel-static-v2";
const IMAGES = "parrel-images-v1";
const KEEP = [CACHE, STATIC, IMAGES, "parrel-open"];

// The picture store keeps our public uploads up to 80 MB and forgets the least recently used ones first.
const IMAGE_INDEX = "/__parrel-images-index";
const MAX_IMAGE = 2 * 1024 * 1024;
const MAX_TOTAL = 80 * 1024 * 1024;
const IMAGE_PREFIXES = ["product-", "variant-", "post-", "avatar-", "banner-", "store-"];
const IMAGE_SKIP = ["chat-", "story-", "review-", "dispute-", "advert-"];
const SIGNED = ["x-amz-", "token=", "signature=", "expires=", "policy=", "key-pair-id="];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  // Old picture caches go too, and so does the legacy blob store that held chat media
  const stale = (k) => k === "parrel-media-v1" || (k !== IMAGES && (k.startsWith("parrel-images-") || !KEEP.includes(k)));
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(stale).map((k) => caches.delete(k)))));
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

// Public uploads only: chat, stories, reviews, disputes and adverts stay private, and signed links are never kept.
const isPublicImage = (req, url) => {
  if (req.destination !== "image" || req.headers.has("authorization") || req.headers.has("range")) return false;
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.pathname.toLowerCase().includes("/admin")) return false;
  const query = url.search.toLowerCase();
  if (SIGNED.some((s) => query.includes(s))) return false;
  const name = url.pathname.slice(url.pathname.lastIndexOf("/") + 1).toLowerCase();
  if (!name || IMAGE_SKIP.some((p) => name.startsWith(p))) return false;
  return IMAGE_PREFIXES.some((p) => name.startsWith(p));
};

// The index (url, bytes, last used) lives in the same cache. One picture job runs at a time, so two tabs cannot write over
// each other, and an entry stays only while its picture is really in the cache.
let imageQueue = Promise.resolve();
const imageTask = (job) => {
  const run = imageQueue.then(job);
  imageQueue = run.catch(() => {});
  return run;
};
const readIndex = async (cache) => {
  try {
    const hit = await cache.match(new Request(IMAGE_INDEX));
    const list = hit ? await hit.json() : [];
    return Array.isArray(list) ? list.filter((e) => e && typeof e.u === "string" && typeof e.s === "number" && typeof e.t === "number") : [];
  } catch { return []; }
};
const writeIndex = (cache, list) => cache.put(new Request(IMAGE_INDEX), new Response(JSON.stringify(list), { headers: { "content-type": "application/json" } }));
const keepIndexEntry = async (cache, url, size) => {
  const list = await readIndex(cache);
  const now = Date.now();
  const entry = list.find((e) => e.u === url);
  if (entry) { entry.s = size; entry.t = now; } else list.push({ u: url, s: size, t: now });
  const have = new Set((await cache.keys()).map((k) => k.url));
  const kept = list.filter((e) => have.has(e.u)).sort((a, b) => a.t - b.t);
  let total = kept.reduce((n, e) => n + e.s, 0);
  while (total > MAX_TOTAL && kept.length > 1) {
    const old = kept.shift();
    total -= old.s;
    await cache.delete(old.u);
  }
  await writeIndex(cache, kept);
};
const touchImage = async (cache, url) => {
  try {
    const list = await readIndex(cache);
    const entry = list.find((e) => e.u === url);
    if (!entry || Date.now() - entry.t < 60 * 60 * 1000) return;
    entry.t = Date.now();
    await writeIndex(cache, list);
  } catch { /* ignore */ }
};
// Only a small, public picture the app is allowed to read is kept: an opaque, private or huge answer goes to the page once.
const storeImage = async (cache, req, res) => {
  try {
    if (!res || !res.ok || res.type === "opaque") return;
    const type = res.headers.get("content-type") || "";
    if (!type.toLowerCase().startsWith("image/")) return;
    if (res.headers.has("set-cookie")) return;
    const control = (res.headers.get("cache-control") || "").toLowerCase();
    if (control.includes("private") || control.includes("no-store")) return;
    const blob = await res.clone().blob();
    if (!blob.size || blob.size > MAX_IMAGE) return;
    await cache.put(req, res);
    await keepIndexEntry(cache, req.url, blob.size);
  } catch { /* storage full or blocked: the browser's own cache still helps */ }
};
const refreshImage = async (cache, req) => {
  try {
    await storeImage(cache, req, await fetch(req));
  } catch { /* offline: the saved copy is still right */ }
};
// Returned as a plain promise pair, because waitUntil must be called before the handler returns: called after an await it
// throws and the picture would silently skip the cache. A hit answers at once while its refresh runs in the background.
const imageJob = (req) => {
  const job = caches.open(IMAGES).then(async (cache) => {
    const hit = await cache.match(req);
    if (hit) return { cache, hit, net: null };
    return { cache, hit: null, net: await fetch(req) };
  });
  const response = job.then(({ hit, net }) => hit || net).catch(() => fetch(req));
  const work = imageTask(() => job.then(async ({ cache, hit, net }) => {
    if (hit) { await touchImage(cache, req.url); await refreshImage(cache, req); return; }
    if (net && net.ok) await storeImage(cache, req, net);
  }).catch(() => {}));
  return { response, work };
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  const url = new URL(req.url);
  // Pictures usually come from the upload host, which is another origin, so this runs before the same-origin check
  if (isPublicImage(req, url)) {
    const image = imageJob(req);
    event.waitUntil(image.work);
    event.respondWith(image.response);
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Built files have a new name whenever they change, so a saved copy is always right
  if (url.pathname.startsWith("/_next/static/")) { event.respondWith(cacheFirst(req)); return; }
  // Logos and icons change rarely: show the saved copy and refresh it in the background
  if (url.pathname.startsWith("/brand/") || url.pathname.startsWith("/icons/") || /\.(?:woff2?|ttf|otf)$/i.test(url.pathname)) { event.respondWith(staleWhileRevalidate(req)); }
});

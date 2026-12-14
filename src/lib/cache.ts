// Remembers the last result of a page's data so a page draws at once with what it knew last time and fresh data
// replaces it quietly in the background.
//  1. Memory: instant while the app is open.
//  2. Hot (localStorage): the newest entries, read synchronously after a restart so the first paint is never empty.
//  3. Full (IndexedDB): everything that fits in 20 MB, read behind the first paint.
// Entries expire after a week, private fields are never stored, and the least recently used entries go first when space runs out.
const mem = new Map<string, { u: string; v: unknown }>();
const PREFIX = "parrel:c:";
const OWNER = "parrel:c-owner";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRY = 2_000_000; // chars of JSON; bigger values stay in memory for this session only
const MAX_TOTAL = 20 * 1024 * 1024; // bytes in IndexedDB
const MAX_HOT = 2 * 1024 * 1024; // bytes in localStorage
const HOUR = 60 * 60 * 1000;
const TRIM_EVERY = 60_000;
const DB_NAME = "parrel-cache-v1";
const STORE = "entries";
const IMAGES = "parrel-images-v1";
const IMAGE_INDEX = "/__parrel-images-index";
const SENSITIVE = new Set(["auth", "session", "token", "order", "orders", "checkout", "pay", "payment", "paystack", "card", "address", "phone", "admin", "secret", "delivery", "password"]);
const PRIVATE = new Set(["phone", "email", "address", "token", "password", "secret", "card", "cvv", "session", "authorization", "iban", "payment", "paystack", "signature", "account_number"]);

const hasLS = () => { try { return typeof localStorage !== "undefined"; } catch { return false; } };
const hasIDB = () => { try { return typeof indexedDB !== "undefined"; } catch { return false; } };
const word = (name: string, list: Set<string>) => { const k = name.toLowerCase(); return k.split(/[:_-]+/).some((w) => list.has(w)) || list.has(k); };

/** True for keys that hold money or one person's private details: those are never saved on the device. */
export const isSensitiveKey = (key: string) => word(key, SENSITIVE);

/** Deep copy without phone numbers, emails, addresses, tokens and other private fields, so nothing private reaches the device. */
export const stripPrivate = <T,>(value: T): T => {
  try {
    const text = JSON.stringify(value, (k, v) => (k && word(k, PRIVATE) ? undefined : v));
    return text === undefined ? value : (JSON.parse(text) as T);
  } catch { return value; }
};

// Keys that hold one person's private lists are saved on the device only for the signed in person
type Stored = { t: number; u: string; v: unknown };
type Row = { key: string; uid: string; size: number; usedAt: number; value: unknown };
const pending = new Map<string, unknown>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let currentUid = "";
let started = false;

function uid() {
  if (currentUid) return currentUid;
  if (!hasLS()) return "";
  try { currentUid = localStorage.getItem(OWNER) || ""; } catch { /* ignore */ }
  return currentUid;
}

// IndexedDB hands everything back as events, so each call is wrapped in a promise that never rejects
let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  if (!hasIDB()) return Promise.resolve(null);
  if (!opening) opening = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (db.objectStoreNames.contains(STORE)) return;
        db.createObjectStore(STORE, { keyPath: "key" }).createIndex("usedAt", "usedAt");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return opening;
}

function ask<T>(run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return open().then((db) => new Promise<T | undefined>((resolve) => {
    if (!db) return resolve(undefined);
    try {
      const t = db.transaction(STORE, "readonly");
      const req = run(t.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
      t.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  })).catch(() => undefined);
}

function write(row: Row): Promise<boolean> {
  return open().then((db) => new Promise<boolean>((resolve) => {
    if (!db) return resolve(false);
    try {
      const t = db.transaction(STORE, "readwrite");
      t.objectStore(STORE).put(row);
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
      t.onabort = () => resolve(false);
    } catch { resolve(false); }
  })).catch(() => false);
}

function drop(keys: string[]): Promise<boolean> {
  if (!keys.length) return Promise.resolve(true);
  return open().then((db) => new Promise<boolean>((resolve) => {
    if (!db) return resolve(false);
    try {
      const t = db.transaction(STORE, "readwrite");
      const store = t.objectStore(STORE);
      keys.forEach((k) => store.delete(k));
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
      t.onabort = () => resolve(false);
    } catch { resolve(false); }
  })).catch(() => false);
}

// One write at a time, so a burst from several screens cannot interleave or leave the store half trimmed
let queue: Promise<unknown> = Promise.resolve();
const enqueue = (task: () => Promise<unknown>) => { queue = queue.then(task).catch(() => {}); };

async function rows(): Promise<Row[]> {
  const all = await ask<Row[]>((s) => s.getAll());
  return Array.isArray(all) ? all : [];
}

/** Drops expired rows and the least recently used rows until the store fits its budget. */
async function trimDb(limit = MAX_TOTAL) {
  const all = await rows();
  if (!all.length) return;
  const now = Date.now();
  const dead: string[] = [];
  const live: Row[] = [];
  for (const r of all) {
    if (!r || !r.key) continue;
    if (now - (r.usedAt || 0) > MAX_AGE) dead.push(r.key); else live.push(r);
  }
  live.sort((a, b) => (a.usedAt || 0) - (b.usedAt || 0));
  let total = live.reduce((n, r) => n + (r.size || 0), 0);
  for (const r of live) { if (total <= limit) break; dead.push(r.key); total -= r.size || 0; }
  if (dead.length) await drop(dead);
}

let trimmedAt = 0;
function trimSoon() {
  const now = Date.now();
  if (now - trimmedAt < TRIM_EVERY) return;
  trimmedAt = now;
  enqueue(() => trimDb());
}

async function saveRow(row: Row) {
  if (await write(row)) { trimSoon(); return; }
  // Probably full: make room once, then give up quietly rather than showing an error
  await trimDb(Math.floor(MAX_TOTAL * 0.7));
  if (await write(row)) trimSoon();
}

function trimHot() {
  if (!hasLS()) return;
  try {
    const each: { k: string; t: number; b: number }[] = [];
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const raw = localStorage.getItem(k) || "";
      let t = 0;
      try { t = (JSON.parse(raw) as Stored).t || 0; } catch { /* broken entry */ }
      each.push({ k, t, b: raw.length * 2 });
      total += raw.length * 2;
    }
    if (total <= MAX_HOT) return;
    each.sort((a, b) => a.t - b.t);
    for (const r of each) {
      if (total <= MAX_HOT) break;
      localStorage.removeItem(r.k);
      total -= r.b;
    }
  } catch { /* ignore */ }
}

function flush() {
  flushTimer = null;
  if (!hasLS()) { pending.clear(); return; }
  const u = uid();
  const at = Date.now();
  pending.forEach((value, key) => {
    try {
      const raw = JSON.stringify({ t: at, u, v: value } satisfies Stored);
      if (raw.length > MAX_ENTRY || raw.length * 2 > MAX_HOT) { localStorage.removeItem(PREFIX + key); return; }
      try { localStorage.setItem(PREFIX + key, raw); }
      catch { trimHot(); try { localStorage.setItem(PREFIX + key, raw); } catch { /* still full */ } }
    } catch { /* not serialisable */ }
  });
  pending.clear();
  trimHot();
}

function schedule() {
  if (flushTimer || typeof window === "undefined") return;
  flushTimer = setTimeout(() => {
    if ("requestIdleCallback" in window) (window as any).requestIdleCallback(flush, { timeout: 1500 }); else flush();
  }, 500);
}

/** A saved value if it is already on this device, without waiting for the database. */
export const getCache = <T,>(key: string): T | undefined => {
  if (isSensitiveKey(key)) return undefined;
  const u = uid();
  const hit = mem.get(key);
  if (hit) {
    if (hit.u !== u) { mem.delete(key); return undefined; }
    return hit.v as T;
  }
  if (!hasLS()) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as Stored;
    if (!s || s.u !== u || Date.now() - s.t > MAX_AGE) { localStorage.removeItem(PREFIX + key); return undefined; }
    mem.set(key, { u: s.u, v: s.v });
    return s.v as T;
  } catch { return undefined; }
};

/** The same lookup, falling back to the database for values too old or too big for the hot set. */
export const getCacheAsync = async <T,>(key: string): Promise<T | undefined> => {
  const hit = getCache<T>(key);
  if (hit !== undefined) return hit;
  if (isSensitiveKey(key)) return undefined;
  try {
    const row = await ask<Row>((s) => s.get(key));
    const u = uid();
    if (!row) return undefined;
    if (row.uid !== u) { enqueue(() => drop([key])); return undefined; }
    const now = Date.now();
    if (now - row.usedAt > MAX_AGE) { enqueue(() => drop([key])); return undefined; }
    mem.set(key, { u, v: row.value });
    pending.set(key, row.value);
    schedule();
    // Touching the row on every read would be a write per screen; hourly is enough to keep "recent" honest
    if (now - row.usedAt > HOUR) enqueue(() => saveRow({ ...row, usedAt: now }));
    return row.value as T;
  } catch { return undefined; }
};

export const setCache = (key: string, value: unknown) => {
  if (isSensitiveKey(key)) return;
  const clean = stripPrivate(value);
  const u = uid();
  mem.set(key, { u, v: clean });
  try {
    const text = JSON.stringify(clean);
    if (text.length > MAX_ENTRY) { pending.delete(key); enqueue(() => drop([key])); return; }
    pending.set(key, clean);
    schedule();
    const size = text.length * 2;
    enqueue(() => saveRow({ key, uid: u, size, usedAt: Date.now(), value: clean }));
  } catch { pending.delete(key); enqueue(() => drop([key])); }
};

export const clearCache = (key?: string) => {
  const u = uid();
  if (key) {
    mem.delete(key);
    pending.delete(key);
    if (hasLS()) try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
    enqueue(() => drop([key]));
    return;
  }
  mem.clear();
  pending.clear();
  currentUid = "";
  if (hasLS()) try {
    const gone: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(PREFIX) || k === OWNER)) gone.push(k);
    }
    gone.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
  enqueue(async () => {
    const dead = (await rows()).filter((r) => !u || r.uid === u).map((r) => r.key);
    await drop(dead);
  });
};

/** Clears every saved list for keys that start with a word, for example "msgs:" */
export const clearCachePrefix = (prefix: string) => {
  Array.from(mem.keys()).filter((k) => k.startsWith(prefix)).forEach((k) => mem.delete(k));
  Array.from(pending.keys()).filter((k) => k.startsWith(prefix)).forEach((k) => pending.delete(k));
  if (hasLS()) try {
    const gone: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX + prefix)) gone.push(k);
    }
    gone.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
  const u = uid();
  enqueue(async () => {
    const dead = (await rows()).filter((r) => r.key.startsWith(prefix) && (!u || r.uid === u)).map((r) => r.key);
    await drop(dead);
  });
};

/** Called once the signed in person is known. If the saved lists belong to someone else, they are wiped so nobody sees another account's data. */
export const bindCacheUser = (next: string) => {
  if (!next) return;
  let prev = "";
  try { if (hasLS()) prev = localStorage.getItem(OWNER) || ""; } catch { /* ignore */ }
  currentUid = next;
  if (prev === next) return;
  if (!prev) {
    // First sign in on this device: what was saved while signed out belongs to this person now
    if (hasLS()) try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(PREFIX)) continue;
        const s = JSON.parse(localStorage.getItem(k) || "") as Stored;
        if (s && !s.u) localStorage.setItem(k, JSON.stringify({ ...s, u: next }));
      }
    } catch { /* ignore */ }
    enqueue(async () => {
      for (const r of await rows()) if (!r.uid) await write({ ...r, uid: next });
    });
  } else {
    mem.clear();
    pending.clear();
    if (hasLS()) try {
      const gone: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(PREFIX)) continue;
        const s = JSON.parse(localStorage.getItem(k) || "") as Stored;
        if (!s || !s.u || s.u === prev) gone.push(k);
      }
      gone.forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
    enqueue(async () => {
      const dead = (await rows()).filter((r) => !r.uid || r.uid === prev).map((r) => r.key);
      await drop(dead);
    });
  }
  try { if (hasLS()) localStorage.setItem(OWNER, next); } catch { /* ignore */ }
};

/** How much of the browser's storage budget the cache uses. Development only. */
export const logStorageEstimate = () => {
  void (async () => {
    try {
      if (typeof navigator === "undefined") return;
      const e = await navigator.storage?.estimate?.();
      if (!e) return;
      const mb = (n = 0) => (n / 1048576).toFixed(1);
      console.info(`[cache] ${mb(e.usage ?? 0)} MB used of ${mb(e.quota ?? 0)} MB`);
    } catch { /* ignore */ }
  })();
};

/** Called once at app start: asks for persistent storage and drops what has expired. */
export const initCache = () => {
  if (started) return;
  started = true;
  try {
    uid();
    if (typeof navigator !== "undefined") void navigator.storage?.persist?.().catch(() => {});
  } catch { /* ignore */ }
  if (process.env.NODE_ENV !== "production") logStorageEstimate();
  enqueue(() => trimDb());
};

/** A message safe to keep on the device: plain text only, nothing that disappears, nothing media. */
export const cacheableMessage = (m: any): any | null => {
  if (!m?.id || String(m.id).startsWith("temp") || !m.conversation_id) return null;
  if ((m.view_mode || "keep") !== "keep" || m.timer_seconds) return null;
  if (Array.isArray(m.attachments) && m.attachments.length) return null;
  if (typeof m.content !== "string" || !m.content.trim()) return null;
  return {
    id: m.id,
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    content: m.content,
    created_at: m.created_at,
    reply_to_id: m.reply_to_id ?? null,
    is_read: !!m.is_read,
  };
};

export const cacheChatMessages = (conversationId: string, messages: any[]) => {
  if (!conversationId) return;
  const kept = (Array.isArray(messages) ? messages : []).map(cacheableMessage).filter(Boolean) as any[];
  kept.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const last = kept.slice(-100);
  if (last.length) setCache(`msgs:${conversationId}`, last);
  else clearCache(`msgs:${conversationId}`);
};

// A chat row's preview keeps only what the list draws, so a photo or a view once message leaves no trace
const cleanLast = (m: any) => {
  if (!m) return null;
  if (m.view_mode && m.view_mode !== "keep") return null;
  const out: any = { id: m.id, conversation_id: m.conversation_id, sender_id: m.sender_id, created_at: m.created_at, is_read: !!m.is_read, content: m.content };
  if (Array.isArray(m.attachments)) out.attachments = m.attachments.map((a: any) => ({ kind: a?.kind, ...(a?.name != null ? { name: a.name } : {}), ...(a?.size != null ? { size: a.size } : {}) }));
  return out;
};

export const cacheChatList = (list: any[]) => {
  setCache("chats", (Array.isArray(list) ? list : []).map((row) => ({
    ...row,
    user: row?.user ? { id: row.user.id, username: row.user.username, display_name: row.user.display_name, avatar_url: row.user.avatar_url } : null,
    lastMessage: cleanLast(row?.lastMessage),
  })));
};

export const forgetChatMessages = (conversationId: string, ids?: string[]) => {
  if (!conversationId) return;
  const key = `msgs:${conversationId}`;
  if (!ids || !ids.length) { clearCache(key); return; }
  const gone = new Set(ids);
  void (async () => {
    try {
      const list = getCache<any[]>(key) ?? (await getCacheAsync<any[]>(key));
      if (!Array.isArray(list)) return;
      const kept = list.filter((m) => !gone.has(m?.id));
      if (kept.length) setCache(key, kept); else clearCache(key);
    } catch { /* ignore */ }
  })();
};

export const forgetPerson = (personId: string) => {
  void (async () => {
    try {
      const list = getCache<any[]>("chats") ?? (await getCacheAsync<any[]>("chats"));
      const all = Array.isArray(list) ? list : [];
      const row = all.find((r) => r?.user?.id === personId);
      if (row?.conversationId) forgetChatMessages(row.conversationId);
      cacheChatList(all.filter((r) => r?.user?.id !== personId));
      clearCache(`profile:${personId}`);
    } catch { /* ignore */ }
  })();
};

/** Removes image files that belonged to a deleted post from the service worker's image cache. */
async function dropImages(urls: string[]) {
  const cache = await caches.open(IMAGES);
  await Promise.all(urls.map((u) => cache.delete(u).catch(() => false)));
  const res = await cache.match(IMAGE_INDEX);
  if (!res) return;
  const index = (await res.json()) as { u: string; s: number; t: number }[];
  if (!Array.isArray(index)) return;
  const gone = new Set(urls);
  await cache.put(IMAGE_INDEX, new Response(JSON.stringify(index.filter((r) => !gone.has(r?.u))), { headers: { "content-type": "application/json" } }));
}

export const forgetPost = (postId: string) => {
  void (async () => {
    try {
      const feed = getCache<{ posts?: any[] }>("feed") ?? (await getCacheAsync<{ posts?: any[] }>("feed"));
      const post = feed?.posts?.find((p) => p?.id === postId);
      const urls = new Set<string>();
      if (post) {
        (Array.isArray(post.image_urls) ? post.image_urls : []).forEach((u: unknown) => { if (typeof u === "string") urls.add(u); });
        if (typeof post.image_url === "string") urls.add(post.image_url);
      }
      clearCache("feed");
      clearCache("explore2");
      if (urls.size && typeof caches !== "undefined") await dropImages(Array.from(urls));
    } catch { /* ignore */ }
  })();
};

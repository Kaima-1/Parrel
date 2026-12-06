// A session cache for database reads. Once something has been read, opening the same page, tab or tray again within a couple
// of minutes draws from this device at once instead of asking the server again. Nothing is kept after the app is closed, and
// everything is dropped when the app has been away (AFK) for a while, so the next open starts fresh.
//
// Safety rules, so the app never shows an out of date screen after something changed:
//  1. Any change that writes data clears every saved read (a like, a follow, an edit, an order action).
//  2. Live data is never saved: chat messages, notifications, orders, payments and similar.
//  3. A read that was still travelling when a change was made is not saved.
//  4. Saved reads are tied to the signed in person's token, so nobody ever sees another account's answers.

type Entry = { t: number; status: number; statusText: string; headers: [string, string][]; body: ArrayBuffer };

const FRESH_FOR = 120_000;          // a saved read is used for 2 minutes
const AWAY_AFTER = 5 * 60_000;      // away from the app for 5 minutes or more: start fresh
const MAX_ENTRIES = 250;
const MAX_BYTES = 600_000;           // one saved read is never bigger than this

const saved = new Map<string, Entry>();
const travelling = new Map<string, Promise<Entry | Response>>();
let generation = 0;
let hiddenAt = 0;
let listening = false;

// Reads that must always be live
const LIVE = /\/rest\/v1\/(messages|message_reactions|conversations|hidden_messages|hidden_attachments|notifications|orders|order_items|order_seller_notes|payments|payouts|payout_accounts|disputes|refunds|push_queue|push_subscriptions|user_subscriptions|subscription_payments|import_jobs|client_errors|feedback|chat_settings|blocks|likes|saved_addresses|saved_cards|stock_alerts|verification|ad_campaigns|user_reports|post_reports|comment_reports|product_reports)(\?|\/|$)/i;
// Writes to these never change anything that is saved, so they do not clear the saved reads
const QUIET_WRITES = /\/rest\/v1\/(messages|message_reactions|conversations|hidden_messages|hidden_attachments|notifications|push_queue|push_subscriptions|client_errors|chat_settings)(\?|\/|$)/i;
// Function calls that only read or only log
const READ_ONLY_RPC = /\/rest\/v1\/rpc\/(is_|get_|my_|can_|seller_|trending|suggested|track_|record_post_view|log_|claim_|release_|validate_|admin_(overview|usage|weekly|top|queue|security|get))/i;
// Function calls whose answers are fine to save
const SAVABLE_RPC = /\/rest\/v1\/rpc\/(trending_hashtags|suggested_accounts|get_top_products|get_site_notice)(\?|$)/i;

export function clearSessionReads() {
  generation++;
  saved.clear();
}

function listen() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt >= AWAY_AFTER) clearSessionReads();
    hiddenAt = 0;
  });
  window.addEventListener("pageshow", (e) => { if ((e as PageTransitionEvent).persisted) clearSessionReads(); });
}

function keyOf(method: string, url: string, headers: Headers, body: unknown) {
  return [method, url, headers.get("authorization") || "", headers.get("accept") || "", headers.get("prefer") || "", headers.get("range") || "", headers.get("accept-profile") || "", typeof body === "string" ? body : ""].join("\n");
}

function remember(key: string, entry: Entry) {
  saved.delete(key);
  saved.set(key, entry);
  while (saved.size > MAX_ENTRIES) {
    const oldest = saved.keys().next().value;
    if (oldest === undefined) break;
    saved.delete(oldest);
  }
}

function toResponse(e: Entry) {
  return new Response(e.body.slice(0), { status: e.status, statusText: e.statusText, headers: e.headers });
}

export function withSessionCache(base: typeof fetch): typeof fetch {
  if (typeof window === "undefined") return base;
  listen();
  return async (input, init) => {
    // Only plain address calls are handled; anything else goes straight through
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : "";
    if (!url || !url.includes("/rest/v1/")) return base(input, init);
    const method = (init?.method || "GET").toUpperCase();
    const isRead = method === "GET" || method === "HEAD";
    const isSavableCall = method === "POST" && SAVABLE_RPC.test(url);

    if ((isRead || isSavableCall) && !LIVE.test(url)) {
      const headers = new Headers(init?.headers);
      const key = keyOf(method, url, headers, init?.body);
      const hit = saved.get(key);
      if (hit && Date.now() - hit.t < FRESH_FOR) {
        saved.delete(key); saved.set(key, hit); // most recently used
        return toResponse(hit);
      }
      if (hit) saved.delete(key);
      // The same read asked twice at once travels once
      if (!init?.signal) {
        const sharing = travelling.get(key);
        if (sharing) { const e = await sharing; if (!(e instanceof Response)) return toResponse(e); }
      }
      const gen = generation;
      const run = (async (): Promise<Entry | Response> => {
        const res = await base(input, init);
        // Errors and empty answers are handed back untouched and never saved
        if (!(res.status === 200 || res.status === 206)) return res;
        const body = await res.arrayBuffer();
        const hs: [string, string][] = [];
        res.headers.forEach((v, k) => { if (!/^(content-encoding|content-length|transfer-encoding)$/i.test(k)) hs.push([k, v]); });
        const entry: Entry = { t: Date.now(), status: res.status, statusText: res.statusText, headers: hs, body };
        if (gen === generation && body.byteLength <= MAX_BYTES) remember(key, entry);
        return entry;
      })();
      if (!init?.signal) {
        travelling.set(key, run);
        run.finally(() => { if (travelling.get(key) === run) travelling.delete(key); }).catch(() => {});
      }
      const out = await run;
      return out instanceof Response ? out : toResponse(out);
    }

    // A change: clear what is saved before and after it, so no read in between can bring back old answers
    const changes = !isRead && !(method === "POST" && READ_ONLY_RPC.test(url)) && !QUIET_WRITES.test(url);
    if (changes) clearSessionReads();
    const res = await base(input, init);
    if (changes) clearSessionReads();
    return res;
  };
}

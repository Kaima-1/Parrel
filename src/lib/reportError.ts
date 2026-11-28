const NOISE = [/ResizeObserver loop/i, /Script error/i, /chrome-extension:/i, /moz-extension:/i, /AbortError/i, /Failed to fetch/i, /Load failed/i, /NetworkError/i, /cancelled/i];
const seen = new Set<string>();
let sent = 0;

/** Sends an error to our own log. Quiet by design: at most 5 per page load, never the same one twice, and never a reason to break the page. */
export function reportError(error: unknown, where = "window") {
  try {
    const e = error as { message?: string; stack?: string } | string | undefined;
    const message = String(typeof e === "string" ? e : e?.message || "Unknown error").slice(0, 500);
    const stack = typeof e === "object" && e?.stack ? String(e.stack).slice(0, 2000) : "";
    if (NOISE.some((n) => n.test(message) || n.test(stack))) return;
    const key = message.slice(0, 160);
    if (seen.has(key) || sent >= 5) return;
    seen.add(key);
    sent++;
    fetch("/api/log-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: `[${where}] ${message}`, stack, url: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* reporting must never throw */ }
}

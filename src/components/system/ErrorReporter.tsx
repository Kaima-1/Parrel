"use client";
import { useEffect } from "react";
import { reportError } from "@/lib/reportError";

/** Listens for errors nobody caught and sends them to the error log. It shows nothing. */
// After a new version goes live, a page that was already open can ask for a script file that no longer exists
// ("Failed to load chunk"). One quiet reload fetches the new version; the guard stops a reload loop.
const STALE = /Failed to load chunk|ChunkLoadError|Loading chunk .* failed|Importing a module script failed/i;
function reloadOnceIfStale(err: unknown) {
  try {
    const text = String((err as any)?.message || err || "");
    if (!STALE.test(text) && !STALE.test(String((err as any)?.name || ""))) return false;
    const last = Number(sessionStorage.getItem("parrel:stale-reload") || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem("parrel:stale-reload", String(Date.now()));
    window.location.reload();
    return true;
  } catch { return false; }
}

export default function ErrorReporter() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => { if (reloadOnceIfStale(ev.error || ev.message)) return; reportError(ev.error || ev.message, "error"); };
    const onRejection = (ev: PromiseRejectionEvent) => { if (reloadOnceIfStale(ev.reason)) return; reportError(ev.reason, "promise"); };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}

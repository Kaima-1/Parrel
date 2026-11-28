"use client";
import { useEffect } from "react";
import { reportError } from "@/lib/reportError";

/** Listens for errors nobody caught and sends them to the error log. It shows nothing. */
export default function ErrorReporter() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => reportError(ev.error || ev.message, "error");
    const onRejection = (ev: PromiseRejectionEvent) => reportError(ev.reason, "promise");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}

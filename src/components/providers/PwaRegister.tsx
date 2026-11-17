"use client";
import { useEffect } from "react";

/** Registers the service worker so the site can be installed. Production only, so it never interferes with local development. */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

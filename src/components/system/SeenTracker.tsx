"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { markPageSeen } from "@/lib/seenPages";

/**
 * Notes a page as "seen" once it has really finished loading (no loading skeleton left on screen).
 * Also clears the "seen" mark when going offline, so the skeleton shows immediately.
 * A warm page may hide its skeleton for the first 1.5 seconds only.
 */
export default function SeenTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    const handleOnline = () => markPageSeen(pathname);
    const handleOffline = () => {
      try {
        const all = JSON.parse(sessionStorage.getItem("parrel:seen-pages") || "{}");
        delete all[pathname];
        sessionStorage.setItem("parrel:seen-pages", JSON.stringify(all));
      } catch { /* storage unavailable */ }
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    let tries = 0;
    const t = setInterval(() => {
      tries += 1;
      const loading = document.querySelector('[role="status"][aria-busy="true"]');
      if (!loading) { markPageSeen(pathname); clearInterval(t); }
      else if (tries > 40) clearInterval(t);
    }, 300);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [pathname]);
  return null;
}

"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { markPageSeen } from "@/lib/seenPages";

/**
 * Notes a page as "seen" once it has really finished loading (no loading skeleton left on screen), so coming back to it
 * within the time frame (see seenPages.ts) shows no skeleton at all.
 */
export default function SeenTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    let tries = 0;
    const t = setInterval(() => {
      tries += 1;
      const loading = document.querySelector('[role="status"][aria-busy="true"]');
      if (!loading) { markPageSeen(pathname); clearInterval(t); }
      else if (tries > 40) clearInterval(t);
    }, 300);
    return () => clearInterval(t);
  }, [pathname]);
  return null;
}

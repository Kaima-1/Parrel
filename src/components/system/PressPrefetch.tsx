"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Starts loading the next page the moment a finger touches a link, which is about 100 to 200 ms before the tap finishes,
 * so the page is often already there when the tap completes. Links to other sites, downloads and the same page are skipped.
 */
export default function PressPrefetch() {
  const router = useRouter();
  useEffect(() => {
    const seen = new Set<string>();
    const onDown = (e: PointerEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//") || href === location.pathname + location.search || seen.has(href)) return;
      seen.add(href);
      if (seen.size > 200) seen.clear();
      try { router.prefetch(href); } catch { /* ignore */ }
    };
    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [router]);
  return null;
}

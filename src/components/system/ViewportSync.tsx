"use client";

import { useEffect } from "react";

/** Keeps the whole app in step with rotation and window resizing on phones, iPads and desktops.
 *  It publishes the real width and height (--app-w, --app-h) and sets data-orient and data-short on <html>,
 *  so layouts can adapt to landscape phones and any window size without a reload. */
export default function ViewportSync() {
  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const vv = window.visualViewport;
      const w = Math.round(vv?.width || window.innerWidth);
      const h = Math.round(vv?.height || window.innerHeight);
      root.style.setProperty("--app-w", `${w}px`);
      // The height is only published while no keyboard is open, so rotating never leaves a stale value behind
      const typing = (() => { const el = document.activeElement as HTMLElement | null; return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable); })();
      if (!typing) root.style.setProperty("--app-h", `${h}px`);
      // Orientation and "short" come from the screen itself, never from the visible height, because an open keyboard also makes the visible height small
      const land = window.screen?.orientation ? window.screen.orientation.type.startsWith("landscape") : Math.abs(Number((window as any).orientation) || 0) === 90;
      root.dataset.orient = land ? "landscape" : "portrait";
      root.dataset.short = land && Math.min(window.screen?.width || w, window.screen?.height || h) < 520 ? "1" : "0";
      root.dataset.size = w < 640 ? "phone" : w < 1024 ? "tablet" : "desktop";
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
    // Rotation settles a moment after the event on iOS, so it is measured again shortly afterwards
    const rotated = () => { queue(); setTimeout(queue, 120); setTimeout(queue, 400); };
    apply();
    window.addEventListener("resize", queue);
    window.addEventListener("orientationchange", rotated);
    window.visualViewport?.addEventListener("resize", queue);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", queue);
      window.removeEventListener("orientationchange", rotated);
      window.visualViewport?.removeEventListener("resize", queue);
    };
  }, []);
  return null;
}

"use client";

import { useEffect } from "react";

/**
 * Keeps a full screen page glued to the part of the screen you can actually see.
 * On iPhones the keyboard slides over the page and Safari scrolls the page up to keep the text field in view,
 * which pushes the top bar under the notch. This publishes the visible height and offset as --vv-h and --vv-top,
 * puts the page back to the top whenever Safari scrolls it, and locks the page behind so nothing slips.
 * Updates are grouped into one per screen frame and skipped when nothing changed, so typing never makes the layout flicker.
 */
export function useVisualViewport(active = true, hideNav = true) {
  useEffect(() => {
    if (!active) return;
    const vv = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    let lastH = -1;
    let lastTop = -1;
    const apply = () => {
      frame = 0;
      const h = Math.round(vv ? vv.height : window.innerHeight);
      const top = Math.round(vv ? vv.offsetTop : 0);
      if (h !== lastH) { root.style.setProperty("--vv-h", `${h}px`); lastH = h; }
      if (top !== lastTop) { root.style.setProperty("--vv-top", `${top}px`); lastTop = top; }
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    // Visual viewport events already arrive once per change, so they are applied at once (a frame of delay is what let the bar lag behind the keyboard)
    const schedule = apply;
    apply();
    // The chat list also follows the visible area, but keeps its bottom bar; only the chat room covers it
    const lockClass = hideNav ? "layer-open" : "page-locked";
    root.classList.add(lockClass);
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("orientationchange", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("orientationchange", schedule);
      root.classList.remove(lockClass);
      root.style.removeProperty("--vv-h");
      root.style.removeProperty("--vv-top");
    };
  }, [active, hideNav]);
}


"use client";

import { useEffect, useRef } from "react";

/**
 * Swipe sideways on a page to move to the next or previous tab (phones and iPads).
 * It ignores swipes that start on something that scrolls sideways, on text boxes, sliders and videos, and anything inside an open tray,
 * so carousels and sliders keep working.
 */
export function useSwipeTabs(ref: React.RefObject<HTMLElement | null>, onPrev: () => void, onNext: () => void, enabled = true) {
  const prev = useRef(onPrev);
  const next = useRef(onNext);
  prev.current = onPrev;
  next.current = onNext;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let sx = 0, sy = 0, st = 0, ok = false;

    const blocked = (t: HTMLElement | null) => {
      for (let n: HTMLElement | null = t; n && n !== el; n = n.parentElement) {
        if (n.matches?.("input, textarea, select, video, audio, [contenteditable=true], [data-no-swipe], [data-overlay], [role=slider], [role=dialog]")) return true;
        if (n.scrollWidth > n.clientWidth + 4) {
          const ox = getComputedStyle(n).overflowX;
          if (ox === "auto" || ox === "scroll") return true;
        }
      }
      return false;
    };
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { ok = false; return; }
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; st = Date.now();
      ok = !blocked(e.target as HTMLElement);
    };
    const end = (e: TouchEvent) => {
      if (!ok) return;
      ok = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st > 700 || Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
      if (dx < 0) next.current(); else prev.current();
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchend", end, { passive: true });
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchend", end); };
  }, [ref, enabled]);
}

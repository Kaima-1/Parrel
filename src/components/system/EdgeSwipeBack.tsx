"use client";
import { useEffect } from "react";

const EDGE = 24;
const DISTANCE = 80;

/** Installed iPhones have no system back swipe, so the left screen edge does it. */
export default function EdgeSwipeBack() {
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
    if (!ios || !standalone) return;
    let x0 = 0;
    let y0 = 0;
    let tracking = false;
    let fired = false;
    const node = (e: TouchEvent) => (e.target instanceof Element ? e.target : null);

    const start = (e: TouchEvent) => {
      fired = false;
      if (e.touches.length !== 1) { tracking = false; return; }
      const t = e.touches[0];
      tracking = t.clientX <= EDGE && !node(e)?.closest("input, textarea, [contenteditable=true], [data-no-edge-back]");
      if (tracking) { x0 = t.clientX; y0 = t.clientY; }
    };
    const move = (e: TouchEvent) => {
      if (!tracking || fired || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - x0;
      const dy = t.clientY - y0;
      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) { tracking = false; return; }
      if (dx < DISTANCE || Math.abs(dy) > 60) return;
      fired = true;
      tracking = false;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      window.history.back();
    };
    const end = () => { tracking = false; };

    document.addEventListener("touchstart", start, { capture: true, passive: true });
    document.addEventListener("touchmove", move, { capture: true, passive: false });
    document.addEventListener("touchend", end, { capture: true, passive: true });
    document.addEventListener("touchcancel", end, { capture: true, passive: true });
    return () => {
      document.removeEventListener("touchstart", start, { capture: true });
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
    };
  }, []);
  return null;
}

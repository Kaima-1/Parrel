"use client";

import { useEffect, useState } from "react";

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

/** True while the on screen keyboard is open and a text box has the cursor. Used to tuck the bottom bar away so it never rides up above the keyboard. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let base = Math.max(window.innerHeight, vv.height);
    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const check = () => {
      base = Math.max(base, window.innerHeight);
      const next = base - vv.height > 140 && typing();
      setOpen((o) => (o === next ? o : next));
    };
    const reset = () => { base = window.innerHeight; check(); };
    vv.addEventListener("resize", check);
    window.addEventListener("focusin", check);
    window.addEventListener("focusout", () => setTimeout(check, 50));
    window.addEventListener("orientationchange", reset);
    return () => {
      vv.removeEventListener("resize", check);
      window.removeEventListener("focusin", check);
      window.removeEventListener("orientationchange", reset);
    };
  }, []);
  return open;
}

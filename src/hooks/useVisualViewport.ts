"use client";

import { useEffect } from "react";

/** True when the focused element is a text field, so the keyboard is actually up. */
export function textFieldFocused() {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  const type = (el as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "range", "file", "submit", "reset", "image", "color"].includes(type);
}

/**
 * Keeps a full screen page glued to the part of the screen you can actually see.
 * On iPhones the keyboard slides over the page and Safari scrolls the page up to keep the text field in view,
 * which pushes the top bar under the notch. This publishes the visible height and offset as --vv-h and --vv-top,
 * puts the page back to the top whenever Safari scrolls it, and locks the page behind so nothing slips.
 * The variables only exist while typing: with the keyboard closed the page uses plain 100dvh, so iOS cannot leave
 * a short keyboard-plus-Done-bar height behind after the keyboard closes.
 */
export function useVisualViewport(active = true, hideNav = true) {
  useEffect(() => {
    if (!active) return;
    const vv = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    let settleUntil = 0;
    let lastH = -1;
    let lastTop = -1;

    const clear = () => {
      if (lastH !== -1) { root.style.removeProperty("--vv-h"); lastH = -1; }
      if (lastTop !== -1) { root.style.removeProperty("--vv-top"); lastTop = -1; }
      root.removeAttribute("data-typing");
    };

    const apply = () => {
      if (!textFieldFocused()) { clear(); return; }
      const h = Math.round(vv ? vv.height : window.innerHeight);
      const top = Math.max(0, Math.round(vv ? vv.offsetTop : 0));
      if (h !== lastH) { root.style.setProperty("--vv-h", `${h}px`); lastH = h; }
      if (top !== lastTop) { root.style.setProperty("--vv-top", `${top}px`); lastTop = top; }
      root.setAttribute("data-typing", "1");
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };

    const loop = () => {
      frame = 0;
      apply();
      // iOS reports the keyboard plus its Done accessory bar as one last short height on close. Keep measuring for a
      // moment until the visual viewport is the window again, then stop; the variables are already gone either way.
      if (performance.now() < settleUntil && (!vv || Math.abs(vv.height - window.innerHeight) > 1)) {
        frame = requestAnimationFrame(loop);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    const onFocusIn = () => {
      settleUntil = 0;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      apply();
    };
    const onFocusOut = () => {
      clear();
      settleUntil = performance.now() + 600;
      schedule();
    };

    apply();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    window.addEventListener("orientationchange", schedule);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("orientationchange", schedule);
      root.style.removeProperty("--vv-h");
      root.style.removeProperty("--vv-top");
      root.removeAttribute("data-typing");
    };
  }, [active]);

  // Opening or closing the chat room only swaps which page chrome is covered; it must not tear down the listeners above.
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const lockClass = hideNav ? "layer-open" : "page-locked";
    root.classList.add(lockClass);
    return () => root.classList.remove(lockClass);
  }, [active, hideNav]);
}

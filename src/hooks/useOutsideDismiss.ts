"use client";

import { useEffect, useRef } from "react";

// Swallows the single click that follows an outside pointer dismissal, even after the popup unmounts.
function swallowNextClick() {
  const stop = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    cleanup();
  };
  const timer = setTimeout(cleanup, 400);
  function cleanup() {
    clearTimeout(timer);
    window.removeEventListener("click", stop, true);
    window.removeEventListener("pointerdown", cleanup, true);
  }
  window.addEventListener("click", stop, true);
  window.addEventListener("pointerdown", cleanup, true);
}

/**
 * Closes a popup when the person taps or clicks outside it.
 *
 * Mouse: closes on press and swallows the matching click so buttons underneath never activate.
 * Touch: closes on the first tap anywhere outside (even non-clickable areas on iOS) and swallows
 * any resulting click so closing a popup never also presses whatever sits underneath it.
 * Scrolling does not count as a tap, so it never closes by accident.
 *
 * `inside` should return true for elements that belong to the popup (and the button that opened it).
 */
export function useOutsideDismiss(active: boolean, inside: (target: Element) => boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  const insideRef = useRef(inside);
  closeRef.current = onClose;
  insideRef.current = inside;

  useEffect(() => {
    if (!active) return;
    let lastType = "mouse";
    const since = Date.now();
    let downInside = false;
    let touchDown: { id: number; x: number; y: number } | null = null;
    // Anything that sits on top of the popup (a dialog, a nested overlay) is never "outside"
    const isInside = (t: Element | null) =>
      !t || !!t.closest?.('[data-overlay], [role="dialog"], [aria-modal="true"], [data-keep-open]') || insideRef.current(t);

    const onDown = (e: PointerEvent) => {
      lastType = e.pointerType || "mouse";
      const t = e.target as Element | null;
      downInside = isInside(t);
      if (lastType === "mouse") {
        touchDown = null;
        if (!downInside && Date.now() - since > 120) {
          swallowNextClick();
          closeRef.current();
        }
        return;
      }
      touchDown = !downInside && Date.now() - since > 120 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    };

    const onMove = (e: PointerEvent) => {
      if (!touchDown || e.pointerId !== touchDown.id) return;
      if (Math.hypot(e.clientX - touchDown.x, e.clientY - touchDown.y) > 10) touchDown = null;
    };

    const onUp = (e: PointerEvent) => {
      if (!touchDown || e.pointerId !== touchDown.id) return;
      const moved = Math.hypot(e.clientX - touchDown.x, e.clientY - touchDown.y) > 10;
      touchDown = null;
      if (moved) return;
      swallowNextClick();
      closeRef.current();
    };

    const onCancel = (e: PointerEvent) => {
      if (touchDown && e.pointerId === touchDown.id) touchDown = null;
    };

    const onClick = (e: MouseEvent) => {
      if (lastType === "mouse") return;
      const t = e.target as Element | null;
      if (downInside || !t?.isConnected || Date.now() - since < 120) return;
      if (isInside(t)) return;
      e.preventDefault();
      e.stopPropagation();
      closeRef.current();
    };

    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onCancel, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onCancel, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}

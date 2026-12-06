"use client";

import { useEffect, useRef } from "react";

/**
 * Closes a popup when the person taps or clicks outside it.
 *
 * Mouse: closes on press, so it feels instant.
 * Touch: closes on the tap itself and swallows that tap, so closing a popup never also presses
 * whatever sits underneath it. Scrolling does not count as a tap, so it never closes by accident.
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
    // A popup that has only just become the active one ignores taps for a moment. Without this, the tap that closed
    // a menu or picked an emoji could land on the tray underneath and close it too.
    const since = Date.now();
    let downInside = false;
    // Anything that sits on top of the popup (a dialog, a nested overlay) is never "outside"
    const isInside = (t: Element) => !!t.closest?.('[data-overlay], [role="dialog"], [aria-modal="true"], [data-keep-open]') || insideRef.current(t);

    const onDown = (e: PointerEvent) => {
      lastType = e.pointerType || "mouse";
      downInside = isInside(e.target as Element);
      if (lastType === "mouse" && !downInside && Date.now() - since > 150) closeRef.current();
    };
    const onClick = (e: MouseEvent) => {
      if (lastType === "mouse") return;
      const t = e.target as Element;
      // A tap that started inside the popup is never outside, even if the thing tapped was replaced while it re-drew (emoji lists reorder)
      if (downInside || !t.isConnected || Date.now() - since < 180) return;
      if (isInside(t)) return;
      e.preventDefault();
      e.stopPropagation();
      closeRef.current();
    };

    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}

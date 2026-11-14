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
    // Anything that sits on top of the popup (a dialog, a nested overlay) is never "outside"
    const isInside = (t: Element) => !!t.closest?.('[data-overlay], [role="dialog"], [aria-modal="true"]') || insideRef.current(t);

    const onDown = (e: PointerEvent) => {
      lastType = e.pointerType || "mouse";
      if (lastType === "mouse" && !isInside(e.target as Element)) closeRef.current();
    };
    const onClick = (e: MouseEvent) => {
      if (lastType === "mouse") return;
      if (isInside(e.target as Element)) return;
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

"use client";

import { useEffect } from "react";

// While any popup, sheet or full screen panel is open, the page behind it must not scroll.
// The page is frozen in place and restored to the same spot when the popup closes, which also stops iPhones from
// scrolling the page when you reach the end of the popup's own list.
const OPEN = '[data-overlay], [role="dialog"], [aria-modal="true"], .fixed.inset-0';

export default function ScrollLock() {
  useEffect(() => {
    let locked = false;
    let savedY = 0;
    let frame = 0;

    const anyOpen = () => Array.from(document.querySelectorAll(OPEN)).some((el) => el.getClientRects().length > 0 && !el.closest("[data-no-scroll-lock]"));

    const apply = () => {
      frame = 0;
      const open = anyOpen();
      if (open === locked) return;
      locked = open;
      const b = document.body.style;
      if (open) {
        savedY = window.scrollY;
        b.position = "fixed";
        b.top = `-${savedY}px`;
        b.left = "0";
        b.right = "0";
        b.width = "100%";
        b.overflowY = "scroll"; // keeps the scrollbar space so the page does not jump sideways on desktop
      } else {
        b.position = b.top = b.left = b.right = b.width = b.overflowY = "";
        window.scrollTo(0, savedY);
      }
    };

    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    apply();
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (locked) { const b = document.body.style; b.position = b.top = b.left = b.right = b.width = b.overflowY = ""; }
    };
  }, []);
  return null;
}

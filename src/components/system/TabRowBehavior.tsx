"use client";

import { useEffect } from "react";

/**
 * Every row of tabs in the app (admin, store dashboard, store page, chat details, profile): when a tab becomes the active one,
 * by a tap or a swipe, the row scrolls so that tab sits in the middle. The first and last tabs stop at the edges naturally.
 */
export default function TabRowBehavior() {
  useEffect(() => {
    const centre = (tab: HTMLElement) => {
      const row = tab.closest<HTMLElement>('[role="tablist"], .ui-seg');
      if (!row || row.scrollWidth <= row.clientWidth + 2) return;
      const r = row.getBoundingClientRect(), t = tab.getBoundingClientRect();
      const delta = t.left + t.width / 2 - (r.left + r.width / 2);
      // Never ask for more than the row can really scroll: the first and last tabs stop exactly at the edge, with no empty space after them
      const max = row.scrollWidth - row.clientWidth;
      const target = Math.min(max, Math.max(0, row.scrollLeft + delta));
      if (Math.abs(target - row.scrollLeft) < 2) return;
      row.scrollTo({ left: target, behavior: "smooth" });
    };
    const isActive = (el: Element) => el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") === "page";
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "attributes") {
          const el = m.target as HTMLElement;
          if (isActive(el) && el.closest('[role="tablist"], .ui-seg')) requestAnimationFrame(() => centre(el));
        }
      }
    });
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["aria-selected", "aria-current"] });
    // A tab row that is already showing a tab far to one side centres it when the page opens
    const first = setTimeout(() => document.querySelectorAll('[role="tablist"] [aria-selected="true"], .ui-seg [aria-current="page"], .ui-seg [aria-selected="true"]').forEach((el) => centre(el as HTMLElement)), 350);
    return () => { mo.disconnect(); clearTimeout(first); };
  }, []);
  return null;
}

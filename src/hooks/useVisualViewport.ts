"use client";

import { useEffect } from "react";

/**
 * Keeps a full screen page glued to the part of the screen you can actually see.
 * On iPhones the keyboard slides over the page and Safari scrolls the page up to keep the text field in view,
 * which pushes the top bar under the notch. This publishes the visible height and offset as --vv-h and --vv-top,
 * puts the page back to the top whenever Safari scrolls it, and locks the page behind so nothing slips.
 */
export function useVisualViewport(active = true) {
  useEffect(() => {
    if (!active) return;
    const vv = window.visualViewport;
    const root = document.documentElement;
    const apply = () => {
      const h = vv ? vv.height : window.innerHeight;
      const top = vv ? vv.offsetTop : 0;
      root.style.setProperty("--vv-h", `${Math.round(h)}px`);
      root.style.setProperty("--vv-top", `${Math.round(top)}px`);
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    apply();
    root.classList.add("layer-open");
    vv?.addEventListener("resize", apply);
    vv?.addEventListener("scroll", apply);
    window.addEventListener("scroll", apply, { passive: true });
    window.addEventListener("orientationchange", apply);
    return () => {
      vv?.removeEventListener("resize", apply);
      vv?.removeEventListener("scroll", apply);
      window.removeEventListener("scroll", apply);
      window.removeEventListener("orientationchange", apply);
      root.classList.remove("layer-open");
      root.style.removeProperty("--vv-h");
      root.style.removeProperty("--vv-top");
    };
  }, [active]);
}

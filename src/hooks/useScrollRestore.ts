"use client";
import { useEffect, useRef } from "react";

const KEY = "parrel:scroll:";

/** Remembers where a page was scrolled to, so a return visit lands in the same place. */
export function useScrollRestore(key: string, ready: boolean) {
  const restored = useRef(false);

  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    let y = 0;
    try { y = Number(sessionStorage.getItem(KEY + key)) || 0; } catch { /* storage unavailable */ }
    if (y < 8) return;
    // The second pass catches content that grows after the first paint (pictures, cached rows)
    const timers = [0, 120].map((ms) => setTimeout(() => window.scrollTo(0, y), ms));
    return () => timers.forEach(clearTimeout);
  }, [key, ready]);

  useEffect(() => {
    let timer = 0;
    const save = () => {
      timer = 0;
      if (!restored.current) return;
      try { sessionStorage.setItem(KEY + key, String(Math.round(window.scrollY))); } catch { /* storage unavailable */ }
    };
    const onScroll = () => { if (!timer) timer = window.setTimeout(save, 150); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (timer) clearTimeout(timer);
      save();
    };
  }, [key]);
}

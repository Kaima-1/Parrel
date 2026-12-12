"use client";

import { useEffect, useRef, type RefObject } from "react";

interface UseInViewOptions {
  active?: boolean;
  rootMargin?: string;
  once?: boolean;
  /** IntersectionObserver threshold (0-1 or array). Default 0 (fires on any pixel of entry). */
  threshold?: number | number[];
  /**
   * Dwell time in ms before onIntersect fires while the element stays visible.
   * Cancelled and restarted if the element leaves the viewport mid-count.
   */
  delay?: number;
  /** Fires when the element leaves the viewport (ignored with once). */
  onExit?: () => void;
}

export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  onIntersect: () => void,
  { active = true, rootMargin = "300px 0px", once = false, threshold = 0, delay = 0, onExit }: UseInViewOptions = {},
) {
  const cb = useRef(onIntersect);
  cb.current = onIntersect;
  const exit = useRef(onExit);
  exit.current = onExit;

  useEffect(() => {
    const el = ref.current;
    if (!el || !active || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (delay > 0) {
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => { cb.current(); if (once) io.disconnect(); }, delay);
          } else {
            cb.current();
            if (once) io.disconnect();
          }
        } else {
          if (timer) { clearTimeout(timer); timer = undefined; }
          if (!once) exit.current?.();
        }
      },
      { rootMargin, threshold },
    );
    io.observe(el);
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, active, rootMargin, once, JSON.stringify(threshold), delay]);
}

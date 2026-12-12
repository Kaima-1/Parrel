"use client";

import { useEffect, useRef, type RefObject } from "react";

interface UseInViewOptions {
  active?: boolean;
  rootMargin?: string;
  once?: boolean;
}

export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  onIntersect: () => void,
  { active = true, rootMargin = "300px 0px", once = false }: UseInViewOptions = {},
) {
  const cb = useRef(onIntersect);
  cb.current = onIntersect;

  useEffect(() => {
    const el = ref.current;
    if (!el || !active || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          cb.current();
          if (once) io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, active, rootMargin, once]);
}

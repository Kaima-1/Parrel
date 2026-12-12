"use client";

import { useEffect, useState } from "react";

interface UseActiveSectionOptions {
  rootMargin?: string;
  threshold?: number | number[];
}

/**
 * Multi-element scroll-spy: observes elements with the given ids and tracks
 * which one is most visible in the viewport (highest intersectionRatio among
 * intersecting entries).
 */
export function useActiveSection<T extends string = string>(
  ids: readonly T[],
  { rootMargin = "0px", threshold = [0, 0.1, 0.35, 0.7] }: UseActiveSectionOptions = {},
): [T, (id: T) => void] {
  const [active, setActive] = useState<T>(ids[0]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id as T);
      },
      { rootMargin, threshold },
    );
    sections.forEach((section) => io.observe(section));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(","), rootMargin, JSON.stringify(threshold)]);

  return [active, setActive];
}

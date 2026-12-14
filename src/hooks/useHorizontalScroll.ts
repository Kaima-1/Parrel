"use client";

import { useCallback, useRef, type RefObject } from "react";

/**
 * Converts vertical wheel events to horizontal scroll for containers with overflow-x.
 * Essential for desktop touchpad users who expect to scroll horizontally with a vertical flick.
 * Attach to any div with overflow-x: auto and scroll-snap-type.
 */
export function useHorizontalScroll<T extends HTMLElement = HTMLDivElement>(scrollerRef: RefObject<T> | null = null) {
  const wheelHandler = useCallback((e: WheelEvent) => {
    const target = e.target as HTMLElement;
    const scroller = (scrollerRef?.current ?? target) as HTMLElement | null;
    if (!scroller) return;

    const deltaX = e.deltaX;
    const deltaY = e.deltaY;

    // Only convert when deltaX is small and deltaY is significant (vertical wheel on horizontal container)
    if (Math.abs(deltaX) < Math.abs(deltaY) && (scroller.scrollWidth > scroller.clientWidth || scroller.scrollLeft > 0)) {
      e.preventDefault();
      scroller.scrollBy({ left: -deltaY, behavior: "smooth" });
    }
  }, [scrollerRef]);

  return { wheelHandler };
}

/**
 * Hook to attach wheel event handling to a scrollable container.
 * Returns a ref to attach to the scroll container.
 *
 * @example
 * const { scrollRef } = useHorizontalScrollContainer();
 * <div ref={scrollRef} className="overflow-x-auto snap-x">...</div>
 */
export function useHorizontalScrollContainer() {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleWheel = useCallback((e: WheelEvent) => {
    const container = containerRef.current;
    if (!container) return;

    const deltaX = e.deltaX;
    const deltaY = e.deltaY;

    // Only convert when deltaX is small and deltaY is significant
    if (Math.abs(deltaX) < Math.abs(deltaY) && (container.scrollWidth > container.clientWidth || container.scrollLeft > 0)) {
      e.preventDefault();
      container.scrollBy({ left: -deltaY, behavior: "smooth" });
    }
  }, []);

  return { containerRef, handleWheel };
}
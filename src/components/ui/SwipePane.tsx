"use client";

import { useEffect, useRef } from "react";

/**
 * One tab transition for the whole app, the same as Explore:
 *   - on a phone or iPad the content follows your finger while you swipe sideways (rubber band at the first and last tab)
 *   - letting go past the threshold changes the tab, and the new content slides in from the side it belongs to
 *   - tapping a tab does the same slide, without the drag
 * Wrap the content that changes (all the panes, even the hidden ones that stay alive). index is the active tab, count how many there are.
 * Swipes that start on something that scrolls sideways, a text box, a slider, a video or an open tray are left alone.
 */
const BLOCK = "input, textarea, select, video, audio, [contenteditable=true], [data-no-swipe], [data-overlay], [role=slider], [role=dialog]";

export default function SwipePane({
  index,
  count,
  onIndex,
  children,
  className = "",
  innerClassName = "",
  enabled = true,
}: {
  index: number;
  count: number;
  onIndex: (next: number) => void;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  enabled?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const prev = useRef(index);
  const cb = useRef({ index, count, onIndex });
  cb.current = { index, count, onIndex };

  // The slide: runs whenever the tab changes, by a tap, a swipe or code
  useEffect(() => {
    if (prev.current === index) return;
    const dir = index > prev.current ? 1 : -1;
    prev.current = index;
    const el = inner.current;
    if (!el || typeof el.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [{ transform: `translate3d(${dir * 28}px,0,0)`, opacity: 0 }, { transform: "translate3d(0,0,0)", opacity: 1 }],
      { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [index]);

  // The drag: the content follows the finger
  useEffect(() => {
    const root = outer.current;
    const el = inner.current;
    if (!root || !el || !enabled) return;
    let sx = 0, sy = 0, dx = 0, st = 0;
    let lock: "h" | "v" | null = null;
    let live = false;

    const blocked = (t: HTMLElement | null) => {
      for (let n: HTMLElement | null = t; n && n !== root; n = n.parentElement) {
        if (n.matches?.(BLOCK)) return true;
        if (n.scrollWidth > n.clientWidth + 4) {
          const ox = getComputedStyle(n).overflowX;
          if (ox === "auto" || ox === "scroll") return true;
        }
      }
      return false;
    };
    const start = (e: TouchEvent) => {
      live = false;
      // A pane inside another pane (the Orders filters inside the dashboard) owns the swipes that start on it
      if ((e.target as HTMLElement).closest("[data-swipe-pane]") !== root) return;
      if (cb.current.count < 2 || e.touches.length !== 1 || blocked(e.target as HTMLElement)) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; st = Date.now(); lock = null; live = true;
    };
    const move = (e: TouchEvent) => {
      if (!live) return;
      const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (!lock && (Math.abs(x) > 10 || Math.abs(y) > 10)) lock = Math.abs(x) > Math.abs(y) * 1.3 ? "h" : "v";
      if (lock !== "h") return;
      dx = x;
      const { index: i, count: n } = cb.current;
      const edge = (x > 0 && i === 0) || (x < 0 && i === n - 1);
      el.style.transition = "none";
      el.style.transform = `translate3d(${edge ? x * 0.18 : x * 0.55}px,0,0)`;
    };
    const end = () => {
      if (!live) return;
      live = false;
      const wasH = lock === "h";
      lock = null;
      if (!wasH) return;
      const { index: i, count: n, onIndex: go } = cb.current;
      const quick = Date.now() - st < 300 && Math.abs(dx) > 40;
      const next = Math.abs(dx) > 70 || quick ? i + (dx < 0 ? 1 : -1) : i;
      const target = Math.max(0, Math.min(n - 1, next));
      el.style.transition = "transform .18s ease-out";
      el.style.transform = "translate3d(0,0,0)";
      window.setTimeout(() => { el.style.transition = ""; el.style.transform = ""; }, 200);
      if (target !== i) go(target);
    };
    root.addEventListener("touchstart", start, { passive: true });
    root.addEventListener("touchmove", move, { passive: true });
    root.addEventListener("touchend", end, { passive: true });
    root.addEventListener("touchcancel", end, { passive: true });
    return () => {
      root.removeEventListener("touchstart", start);
      root.removeEventListener("touchmove", move);
      root.removeEventListener("touchend", end);
      root.removeEventListener("touchcancel", end);
    };
  }, [enabled]);

  return (
    <div ref={outer} data-swipe-pane style={{ touchAction: "pan-y" }} className={`overflow-x-clip ${className}`}>
      <div ref={inner} className={innerClassName}>{children}</div>
    </div>
  );
}

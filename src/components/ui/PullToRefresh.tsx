"use client";
import { useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

const THRESHOLD = 64;

/** Pull down from the top of the page to refresh, like a native app. */
export default function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> | unknown }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const callback = useRef(onRefresh);
  callback.current = onRefresh;
  const start = useRef<number | null>(null);
  const x0 = useRef(0);
  const value = useRef(0);
  const crossed = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const reset = () => { start.current = null; value.current = 0; crossed.current = false; setPull(0); };
    const onStart = (e: TouchEvent) => {
      if (busyRef.current || e.touches.length !== 1 || window.scrollY > 0) { start.current = null; return; }
      start.current = e.touches[0].clientY;
      x0.current = e.touches[0].clientX;
      crossed.current = false;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current == null || busyRef.current || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - start.current;
      const dx = Math.abs(e.touches[0].clientX - x0.current);
      if (dy <= 0 || dx > Math.abs(dy) || window.scrollY > 0) { reset(); return; }
      if (dy < 10) return;
      if (e.cancelable) e.preventDefault();
      const next = Math.min(92, dy * 0.55);
      value.current = next;
      setPull(next);
      if (!crossed.current && next >= THRESHOLD) { crossed.current = true; haptics.threshold(); }
    };
    const onEnd = () => {
      if (start.current == null) return;
      const fire = value.current >= THRESHOLD;
      start.current = null;
      if (!fire || busyRef.current) { reset(); return; }
      busyRef.current = true;
      setBusy(true);
      setPull(THRESHOLD);
      Promise.resolve(callback.current()).finally(() => {
        busyRef.current = false;
        setBusy(false);
        reset();
      });
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  if (!busy && pull <= 2) return null;
  const shown = busy ? THRESHOLD : pull;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-[45] flex justify-center"
      style={{ top: "calc(env(safe-area-inset-top, 0px) + 62px)", opacity: Math.min(1, shown / 28) }}
    >
      <span className="glass-pop flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-semibold shadow-lg">
        {busy && (
          <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity=".25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
        {busy ? "Refreshing…" : shown >= THRESHOLD ? "Release to refresh" : "Pull to refresh"}
      </span>
    </div>
  );
}

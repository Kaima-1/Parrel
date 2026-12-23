"use client";

import { useEffect, useState } from "react";

// Quiet confirmation after an action, with an Undo when the action can be taken back.
// It always sits at the bottom, above the home bar, and never covers the middle of the screen.
// `lift` raises it (in pixels) when a panel sits at the bottom, for example the controls on a full screen photo.
export default function Toast({ text, actionLabel = "Undo", onAction, onDismiss, ms = 3200, lift = 0, z = 310 }: { text: string; actionLabel?: string; onAction?: () => void; onDismiss: () => void; ms?: number; lift?: number; z?: number }) {
  // Every toast floats just above the bottom bar (the dock). On full screen pages with no bar (chat details, viewers)
  // it sits where the bar would be, so it appears at the same height on every page.
  const [nav, setNav] = useState(0);
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>("[data-bottom-nav]");
    setNav(bar && bar.offsetParent !== null && getComputedStyle(bar).display !== "none" ? bar.offsetHeight : 0);
  }, []);
  useEffect(() => {
    const t = setTimeout(onDismiss, onAction ? Math.max(ms, 5000) : ms);
    return () => clearTimeout(t);
  }, [text, ms, onDismiss, onAction]);
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ zIndex: z, bottom: nav ? `${nav + lift + 10}px` : `calc(${lift + 56 + 10}px + env(safe-area-inset-bottom, 0px))` }}
      className="fixed left-1/2 -translate-x-1/2 flex items-center gap-3 pl-4 pr-1.5 min-h-[44px] rounded-full toast-pill text-[var(--app-text)] anim-pop max-w-[92vw] pointer-events-auto"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
      <span className="text-[13.5px] font-semibold whitespace-nowrap overflow-hidden text-truncate">{text}</span>
      {onAction && <button onClick={() => onAction()} className="h-8 px-3.5 rounded-full text-[13px] font-extrabold text-[var(--accent)] bg-[var(--accent)]/10 press whitespace-nowrap overflow-hidden text-truncate">{actionLabel}</button>}
    </div>
  );
}

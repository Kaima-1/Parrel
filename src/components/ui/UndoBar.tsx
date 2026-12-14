"use client";

import { useEffect, useState } from "react";

/**
 * The Undo pill shown inside a chat room, overlaying on messages.
 * It goes away by itself after five seconds, the same time a delete waits before it is final.
 */
export default function UndoBar({ text, onUndo, onDismiss, ms = 5000, lift = 0, z = 310, className = "" }: { text: string; onUndo: () => void; onDismiss: () => void; ms?: number; lift?: number; z?: number; className?: string }) {
  const [nav, setNav] = useState(0);
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>("[data-bottom-nav]");
    setNav(bar && bar.offsetParent !== null && getComputedStyle(bar).display !== "none" ? bar.offsetHeight : 0);
  }, []);
  useEffect(() => {
    const t = setTimeout(onDismiss, ms);
    return () => clearTimeout(t);
  }, [text, ms, onDismiss]);
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ zIndex: z, bottom: nav ? `${nav + lift + 10}px` : `calc(${lift + 56 + 10}px + env(safe-area-inset-bottom, 0px))` }}
      className={`fixed left-1/2 -translate-x-1/2 flex items-center gap-3 pl-4 pr-1.5 min-h-[44px] rounded-full toast-pill text-[var(--app-text)] anim-pop max-w-[92vw] pointer-events-auto ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
      <span className="text-[13.5px] font-semibold whitespace-nowrap overflow-hidden text-truncate">{text}</span>
      <button onClick={onUndo} className="h-8 px-3.5 rounded-full text-[13px] font-extrabold text-[var(--accent)] bg-[var(--accent)]/10 press whitespace-nowrap overflow-hidden text-truncate">Undo</button>
    </div>
  );
}
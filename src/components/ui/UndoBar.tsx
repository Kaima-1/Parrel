"use client";

import { useEffect } from "react";

/**
 * The Undo pill shown inside a chat room, right above the text field (not floating over the middle of the screen).
 * It goes away by itself after five seconds, the same time a delete waits before it is final.
 */
export default function UndoBar({ text, onUndo, onDismiss, ms = 5000, className = "" }: { text: string; onUndo: () => void; onDismiss: () => void; ms?: number; className?: string }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, ms);
    return () => clearTimeout(t);
  }, [text, ms, onDismiss]);
  return (
    <div role="status" aria-live="polite" className={`shrink-0 px-3 pt-1 pb-2 flex justify-center bg-[var(--app-bg)] ${className}`}>
      <div className="toast-pill flex items-center gap-3 pl-4 pr-1.5 min-h-[44px] rounded-full max-w-full anim-pop">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
        <span className="text-[13.5px] font-semibold truncate">{text}</span>
        <button onClick={onUndo} className="h-8 px-3.5 rounded-full text-[13px] font-extrabold text-[var(--accent)] bg-[var(--accent)]/10 press">Undo</button>
      </div>
    </div>
  );
}

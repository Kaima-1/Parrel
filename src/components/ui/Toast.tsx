"use client";

import { useEffect } from "react";

// Quiet confirmation after an action, with an Undo when the action can be taken back.
export default function Toast({ text, actionLabel = "Undo", onAction, onDismiss, ms = 5000 }: { text: string; actionLabel?: string; onAction?: () => void; onDismiss: () => void; ms?: number }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, ms);
    return () => clearTimeout(t);
  }, [text, ms, onDismiss]);
  return (
    <div role="status" aria-live="polite" className="fixed z-[310] left-1/2 -translate-x-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-8 flex items-center gap-4 pl-5 pr-2 h-12 rounded-full bg-gray-900 dark:bg-white text-white dark:text-black shadow-2xl anim-pop max-w-[92vw]">
      <span className="text-sm font-medium truncate">{text}</span>
      {onAction && <button onClick={() => { onAction(); }} className="h-9 px-4 rounded-full text-sm font-bold text-blue-300 dark:text-blue-600 active:bg-white/10">{actionLabel}</button>}
    </div>
  );
}

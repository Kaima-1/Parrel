"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";

export interface Choice { label: string; hint?: string; danger?: boolean; onClick: () => void }

/**
 * A short question with clear answers, used before anything that deletes.
 * Same shape as the iOS confirmation: a small grey title and line of text, plain rows, and a separate Cancel.
 * (The extra "hint" lines were dropped on purpose, the label says it already.)
 */
export default function ChoiceSheet({ title, message, choices, onClose }: { title: string; message?: string; choices: Choice[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-end md:items-center justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" role="alertdialog" aria-modal="true" aria-label={title}>
      <div onClick={onClose} className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full max-w-[400px] anim-sheet-calm md:anim-pop">
        <div className="rounded-[18px] overflow-hidden bg-[var(--app-bg)] border border-[var(--glass-line)] shadow-2xl">
          <div className="px-5 pt-3.5 pb-3 text-center">
            <p className="text-[13px] font-semibold text-gray-500">{title}</p>
            {message && <p className="mt-0.5 text-[13px] leading-snug text-gray-500">{message}</p>}
          </div>
          {choices.map((c) => (
            <button
              key={c.label}
              onClick={() => { haptics.select(); c.onClick(); onClose(); }}
              className={`w-full h-[56px] px-4 border-t border-[var(--glass-line)] text-[20px] active:bg-black/5 dark:active:bg-white/10 ${c.danger ? "text-red-500" : "text-[var(--accent)]"}`}
            >{c.label}</button>
          ))}
        </div>
        <button onClick={onClose} className="mt-2 w-full h-[56px] rounded-[18px] bg-[var(--app-bg)] border border-[var(--glass-line)] text-[20px] font-semibold active:bg-black/5 dark:active:bg-white/10">Cancel</button>
      </div>
    </div>,
    document.body
  );
}

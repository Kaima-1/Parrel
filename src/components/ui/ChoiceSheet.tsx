"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import PopRow from "@/components/ui/PopRow";
import type { MenuAction } from "@/types/ui";

export interface ChoiceSheetProps {
  title: string;
  message?: string;
  choices: MenuAction[];
  onClose: () => void;
}

/**
 * A short question with clear answers, used before anything that deletes.
 * A small grey title and line of text, then glass rows that each explain themselves. No Cancel button: tap outside to close.
 */
export default function ChoiceSheet({ title, message, choices, onClose }: ChoiceSheetProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-popup className="fixed inset-0 z-[500] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="alertdialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full max-w-[320px] anim-sheet-calm md:anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="glass-pop rounded-[26px] p-1.5 shadow-2xl">
          <div className="px-5 pt-3.5 pb-2.5 text-center">
            <p className="text-[13px] font-semibold text-gray-500">{title}</p>
            {message && <p className="mt-0.5 text-[13px] leading-snug text-gray-500">{message}</p>}
          </div>
          {choices.map((c) => (
            <PopRow key={c.label} label={c.label} hint={c.hint} danger={c.danger} center noIcon onClick={() => { haptics.select(); c.onClick(); onClose(); }} />
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

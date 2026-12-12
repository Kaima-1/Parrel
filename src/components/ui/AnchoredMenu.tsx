"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { iconFor } from "@/lib/popupIcons";
import type { MenuAction } from "@/types/ui";

export interface AnchoredMenuProps {
  actions: MenuAction[];
  onClose: () => void;
  /** Distance from the top of the screen, below the safe area. Defaults to just under a page header. */
  top?: number;
  z?: number;
}

/**
 * The profile options menu: a small glass card that drops from the top right corner, next to the button that opened it
 * (like the iOS context menu). Icon on the left, nothing under the labels, no divider lines. Tap anywhere else to close.
 */
export default function AnchoredMenu({ actions, onClose, top = 56, z = 400 }: AnchoredMenuProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div data-popup className="fixed inset-0" style={{ zIndex: z }} role="dialog" aria-modal="true" onClick={onClose}>
      <div className="absolute inset-0 scrim-plain anim-fade" />
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-3 w-[min(232px,calc(100vw-24px))] glass-pop rounded-[26px] p-1.5 shadow-2xl anim-pop origin-top-right"
        style={{ top: `calc(env(safe-area-inset-top, 0px) + ${top}px)` }}
      >
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => { haptics.select(); onClose(); a.onClick(); }}
            className={`w-full min-h-[46px] px-4 rounded-[16px] flex items-center gap-4 text-left text-[16px] font-semibold active:bg-black/[0.07] dark:active:bg-white/[0.1] ${a.danger ? "text-red-500" : ""}`}
          >
            <svg className="w-[21px] h-[21px] shrink-0 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={a.icon || iconFor(a.label)} /></svg>
            <span className="truncate">{a.label}</span>
          </button>
        ))}
      </div>
    </div>,
    document.body
  );
}

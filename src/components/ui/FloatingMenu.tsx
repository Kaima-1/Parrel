"use client";

import { useEffect } from "react";
import type { OverlayAction } from "@/components/ui/ActionOverlay";

interface Props {
  /** Screen position of the button that opened the menu */
  anchor: { top: number; left: number; bottom: number; right: number };
  actions: OverlayAction[];
  header?: string;
  onClose: () => void;
  width?: number;
}

// Desktop dropdown that stays on screen wherever its button is
export default function FloatingMenu({ anchor, actions, header, onClose, width = 230 }: Props) {
  useEffect(() => {
    const close = (e: Event) => { if (!(e.target as Element).closest?.("[data-floating-menu]")) onClose(); };
    const closeScroll = () => onClose();
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", closeScroll, true);
    window.addEventListener("resize", closeScroll);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      window.removeEventListener("scroll", closeScroll, true);
      window.removeEventListener("resize", closeScroll);
    };
  }, [onClose]);

  const height = actions.length * 44 + (header ? 40 : 0) + 8;
  const left = Math.min(Math.max(8, anchor.right - width), window.innerWidth - width - 8);
  const top = anchor.bottom + 6 + height > window.innerHeight ? Math.max(8, anchor.top - 6 - height) : anchor.bottom + 6;

  return (
    <div data-floating-menu style={{ top, left, width }} className="fixed z-[150] bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl py-1 anim-pop">
      {header && <p className="px-4 py-2.5 text-xs text-gray-500 border-b border-gray-100 dark:border-gray-700">{header}</p>}
      {actions.map((a) => (
        <button key={a.label} onClick={() => { onClose(); a.onClick(); }} className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-sm font-semibold text-left hover:bg-gray-100 dark:hover:bg-[#333] ${a.danger ? "text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20" : ""}`}>
          {a.label}
          <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={a.icon} /></svg>
        </button>
      ))}
    </div>
  );
}

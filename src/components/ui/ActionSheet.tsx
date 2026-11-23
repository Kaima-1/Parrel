"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";

export interface SheetAction {
  label: string;
  /** SVG path data for a 24px outline icon */
  icon?: string;
  danger?: boolean;
  onClick: () => void;
}

interface Props {
  title?: string;
  actions: SheetAction[];
  onClose: () => void;
  z?: number;
  /** No blur behind it, used over photos and videos */
  plain?: boolean;
}

/** The iOS style action sheet: a glass group of actions and a separate Cancel. A centered card on desktop. */
export default function ActionSheet({ title, actions, onClose, z = 400, plain = false }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ zIndex: z }} role="dialog" aria-modal="true" aria-label={title || "Actions"}>
      <div onClick={onClose} className={`absolute inset-0 anim-fade ${plain ? "scrim-plain" : "scrim"}`} />
      <div className="relative w-full max-w-[420px] anim-tray md:anim-pop">
        <div className="glass-strong rounded-[26px] border border-[var(--glass-line)] overflow-hidden shadow-2xl">
          {title && <p className="px-5 py-3 text-center text-[13px] font-semibold text-gray-500 border-b border-[var(--glass-line)]">{title}</p>}
          {actions.map((a, i) => (
            <button
              key={a.label}
              onClick={() => { haptics.select(); onClose(); a.onClick(); }}
              className={`w-full min-h-[54px] px-5 flex items-center gap-3.5 text-[17px] font-semibold text-left press ${i > 0 || title ? "border-t border-[var(--glass-line)]" : ""} ${a.danger ? "text-red-500" : ""}`}
            >
              {a.icon && <svg className="w-[22px] h-[22px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={a.icon} /></svg>}
              <span className="flex-1 truncate">{a.label}</span>
            </button>
          ))}
        </div>
        <button onClick={onClose} className="mt-2 w-full h-[54px] rounded-[26px] glass-strong border border-[var(--glass-line)] text-[17px] font-bold press shadow-xl">Cancel</button>
      </div>
    </div>,
    document.body
  );
}

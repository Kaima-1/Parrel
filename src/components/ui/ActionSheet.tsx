"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import PopRow from "@/components/ui/PopRow";

export interface SheetAction {
  label: string;
  /** The small line under the label (a default is looked up from the label when left out) */
  hint?: string;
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

/** The universal action sheet: one glass card of options with a line of explanation under each, no Cancel button (tap outside to close). A centered card on desktop. */
export default function ActionSheet({ title, actions, onClose, z = 400, plain = false }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div data-popup className="fixed inset-0 flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ zIndex: z }} role="dialog" aria-modal="true" aria-label={title || "Actions"} onClick={onClose}>
      <div className={`absolute inset-0 anim-fade ${plain ? "scrim-plain" : "scrim"}`} />
      <div className="relative w-full max-w-[420px] anim-tray md:anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="glass-pop rounded-[28px] p-1.5 shadow-2xl max-h-[78dvh] overflow-y-auto no-scrollbar overscroll-contain">
          {title && <p className="px-4 pt-2.5 pb-1.5 text-center text-[13px] font-semibold text-gray-500">{title}</p>}
          {actions.map((a) => (
            <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={() => { haptics.select(); onClose(); a.onClick(); }} />
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

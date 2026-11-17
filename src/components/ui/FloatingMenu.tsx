"use client";

import { useEffect } from "react";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import type { OverlayAction } from "@/components/ui/ActionOverlay";
import { MENU_CARD, MENU_DANGER, MENU_ITEM } from "@/components/ui/menuStyles";

interface Props {
  /** Screen position of the button that opened the menu */
  anchor: { top: number; left: number; bottom: number; right: number };
  actions: OverlayAction[];
  header?: string;
  onClose: () => void;
  width?: number;
}

// Desktop dropdown that stays on screen wherever its button is
export default function FloatingMenu({ anchor, actions, header, onClose, width = 208 }: Props) {
  useOutsideDismiss(true, (t) => !!t.closest?.("[data-floating-menu]"), onClose);

  useEffect(() => {
    const closeScroll = () => onClose();
    window.addEventListener("scroll", closeScroll, true);
    window.addEventListener("resize", closeScroll);
    return () => {
      window.removeEventListener("scroll", closeScroll, true);
      window.removeEventListener("resize", closeScroll);
    };
  }, [onClose]);

  const height = actions.length * 44 + (header ? 40 : 0) + 8;
  const left = Math.min(Math.max(8, anchor.right - width), window.innerWidth - width - 8);
  const top = anchor.bottom + 6 + height > window.innerHeight ? Math.max(8, anchor.top - 6 - height) : anchor.bottom + 6;

  return (
    <div data-floating-menu style={{ top, left, width }} className={`fixed z-[150] ${MENU_CARD} anim-pop`}>
      {header && <p className="px-4 py-2.5 text-xs text-gray-500 border-b border-gray-100 dark:border-gray-700">{header}</p>}
      {actions.map((a) => (
        <button key={a.label} onClick={() => { onClose(); a.onClick(); }} className={`${MENU_ITEM} ${a.danger ? MENU_DANGER : ""}`}>{a.label}</button>
      ))}
    </div>
  );
}

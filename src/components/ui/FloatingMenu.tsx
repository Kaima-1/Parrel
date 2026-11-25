"use client";

import { useEffect } from "react";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import type { OverlayAction } from "@/components/ui/ActionOverlay";
import PopRow from "@/components/ui/PopRow";
import { MENU_CARD } from "@/components/ui/menuStyles";

interface Props {
  /** Screen position of the button that opened the menu */
  anchor: { top: number; left: number; bottom: number; right: number };
  actions: OverlayAction[];
  header?: string;
  onClose: () => void;
  width?: number;
}

// Desktop dropdown that stays on screen wherever its button is
export default function FloatingMenu({ anchor, actions, header, onClose, width = 264 }: Props) {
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

  const height = actions.length * 58 + (header ? 40 : 0) + 12;
  const left = Math.min(Math.max(8, anchor.right - width), window.innerWidth - width - 8);
  const top = anchor.bottom + 6 + height > window.innerHeight ? Math.max(8, anchor.top - 6 - height) : anchor.bottom + 6;

  return (
    <div data-floating-menu style={{ top, left, width }} className={`fixed z-[150] ${MENU_CARD} anim-pop`}>
      {header && <p className="px-4 py-2 text-xs text-gray-500">{header}</p>}
      {actions.map((a) => (
        <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={() => { onClose(); a.onClick(); }} />
      ))}
    </div>
  );
}

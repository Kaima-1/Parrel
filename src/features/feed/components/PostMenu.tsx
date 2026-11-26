"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PopRow from "@/components/ui/PopRow";
import { MENU_CARD } from "@/components/ui/menuStyles";

export interface PostMenuItem { label: string; onClick: () => void; danger?: boolean; hint?: string; icon?: string }

/**
 * The post quick actions. It is drawn on the page itself (a portal), so a profile tab, a scroll area or the bottom bar can never clip it.
 * It opens right beside the three dot button on every screen size (only the full screen preview uses a bottom sheet).
 * Every option explains itself, there are no divider lines and no Cancel button: tap outside to close.
 */
export default function PostMenu({ postId, items, onClose }: { postId: string; items: PostMenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const btn = document.querySelector<HTMLElement>(`[data-panel-trigger="${postId}"]`);
    const menu = ref.current;
    if (!btn || !menu) return;
    const r = btn.getBoundingClientRect();
    const w = 232, h = menu.offsetHeight, edge = 8;
    const left = Math.min(Math.max(edge, r.right - w), window.innerWidth - w - edge);
    const top = r.bottom + 6 + h > window.innerHeight - edge ? Math.max(edge, r.top - 6 - h) : r.bottom + 6;
    setPos({ top, left });
  }, [postId, items.length]);

  // The menu is pinned to the button's spot, so it closes when the page scrolls or resizes under it
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div ref={ref} data-popover={postId} data-popup style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: 232, visibility: pos ? "visible" : "hidden" }} className={`fixed z-[400] ${MENU_CARD} anim-pop`}>
      {items.map((a) => (
        <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={() => { onClose(); a.onClick(); }} />
      ))}
    </div>,
    document.body
  );
}

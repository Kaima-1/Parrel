"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PopRow from "@/components/ui/PopRow";
import { MENU_CARD } from "@/components/ui/menuStyles";

export interface PostMenuItem { label: string; onClick: () => void; danger?: boolean; hint?: string; icon?: string }

/**
 * The post quick actions. It is drawn on the page itself (a portal), so a profile tab, a scroll area or the bottom bar can never clip it.
 * Phones get a glass sheet that rises from the bottom, desktop gets a small menu next to the button.
 * Every option explains itself, there are no divider lines and no Cancel button: tap outside to close.
 */
export default function PostMenu({ postId, items, onClose }: { postId: string; items: PostMenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const phone = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

  useLayoutEffect(() => {
    if (phone) return;
    const btn = document.querySelector<HTMLElement>(`[data-panel-trigger="${postId}"]`);
    const menu = ref.current;
    if (!btn || !menu) return;
    const r = btn.getBoundingClientRect();
    const w = 272, h = menu.offsetHeight, edge = 8;
    const left = Math.min(Math.max(edge, r.right - w), window.innerWidth - w - edge);
    const top = r.bottom + 6 + h > window.innerHeight - edge ? Math.max(edge, r.top - 6 - h) : r.bottom + 6;
    setPos({ top, left });
  }, [phone, postId, items.length]);

  if (typeof document === "undefined") return null;

  if (phone) {
    return createPortal(
      <div data-popover={postId} data-popup className="fixed inset-0 z-[400] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onClick={onClose}>
        <div className="absolute inset-0 scrim anim-fade" />
        <div className="relative w-full max-w-[420px] anim-sheet-calm" onClick={(e) => e.stopPropagation()}>
          <div className="glass-pop rounded-[28px] p-1.5 shadow-2xl max-h-[72dvh] overflow-y-auto no-scrollbar overscroll-contain">
            {items.map((a) => (
              <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={() => { onClose(); a.onClick(); }} />
            ))}
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div ref={ref} data-popover={postId} style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: 272, visibility: pos ? "visible" : "hidden" }} className={`fixed z-[400] ${MENU_CARD} anim-pop`}>
      {items.map((a) => (
        <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={() => { onClose(); a.onClick(); }} />
      ))}
    </div>,
    document.body
  );
}

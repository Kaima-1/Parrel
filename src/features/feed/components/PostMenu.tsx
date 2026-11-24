"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MENU_CARD, MENU_DANGER, MENU_ITEM } from "@/components/ui/menuStyles";

export interface PostMenuItem { label: string; onClick: () => void; danger?: boolean }

/**
 * The post quick actions. It is drawn on the page itself (a portal), so a profile tab, a scroll area or the bottom bar can never clip it.
 * Phones get an iOS style action sheet that rises from the bottom, desktop gets a small menu next to the button.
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
    const w = 224, h = menu.offsetHeight, edge = 8;
    const left = Math.min(Math.max(edge, r.right - w), window.innerWidth - w - edge);
    const top = r.bottom + 6 + h > window.innerHeight - edge ? Math.max(edge, r.top - 6 - h) : r.bottom + 6;
    setPos({ top, left });
  }, [phone, postId, items.length]);

  if (typeof document === "undefined") return null;

  if (phone) {
    return createPortal(
      <div data-popover={postId} className="fixed inset-0 z-[400] flex items-end justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div onClick={onClose} className="absolute inset-0 scrim anim-fade" />
        <div className="relative w-full max-w-[420px] anim-sheet-calm">
          <div className="rounded-[18px] overflow-hidden bg-[var(--app-bg)] border border-[var(--glass-line)] shadow-2xl max-h-[62dvh] overflow-y-auto overscroll-contain">
            {items.map((a, i) => (
              <button key={a.label} onClick={() => { onClose(); a.onClick(); }} className={`w-full h-[52px] px-5 text-[17px] text-center active:bg-black/5 dark:active:bg-white/10 ${i > 0 ? "border-t border-[var(--glass-line)]" : ""} ${a.danger ? "text-red-500" : ""}`}>{a.label}</button>
            ))}
          </div>
          <button onClick={onClose} className="mt-2 w-full h-[52px] rounded-[18px] bg-[var(--app-bg)] border border-[var(--glass-line)] text-[17px] font-semibold active:bg-black/5 dark:active:bg-white/10">Cancel</button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div ref={ref} data-popover={postId} style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: 224, visibility: pos ? "visible" : "hidden" }} className={`fixed z-[400] ${MENU_CARD} anim-pop`}>
      {items.map((a) => (
        <button key={a.label} onClick={() => { onClose(); a.onClick(); }} className={`${MENU_ITEM} ${a.danger ? MENU_DANGER : ""}`}>{a.label}</button>
      ))}
    </div>,
    document.body
  );
}

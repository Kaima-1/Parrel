"use client";

import { useEffect, useRef, useState } from "react";
import { isPhone } from "@/lib/deviceMedia";

interface Props {
  onClose: () => void;
  children: React.ReactNode;
  /** Colors and size of the sheet itself, for example "bg-white dark:bg-[#16146A] h-[60dvh]" */
  className?: string;
  /** Extra classes that place the sheet on desktop, where it is a card instead of a sheet */
  desktopClass?: string;
  z?: number;
  /** Dim the page behind it. Off for the desktop card of a tray that should not hide the chat. */
  dim?: boolean;
  /** Blur the dimmed page on touch devices while this sheet is open. */
  blurBackdrop?: boolean;
  /** Lets the sheet slide up to full height and back (see SheetExpand) */
  expand?: SheetExpand;
}

/**
 * Makes a bottom sheet draggable on phones. Mark the grab handle with data-sheet-handle and any scrolling list
 * inside it with data-sheet-scroll. A downward drag from the handle, or from a list that is at its top, closes it.
 */
export interface SheetExpand { expanded: boolean; onExpand: () => void; onCollapse: () => void }

export function useSheetDrag(sheet: React.RefObject<HTMLElement | null>, backdrop: React.RefObject<HTMLElement | null>, onClose: () => void, active = true, expand?: SheetExpand) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const expandRef = useRef(expand);
  expandRef.current = expand;
  useEffect(() => {
    const el = sheet.current;
    if (!el || !active) return;
    let startY = 0, startT = 0, dy = 0;
    let dragging = false, eligible = false, handled = false;
    let scroller: HTMLElement | null = null;
    const phone = () => isPhone();

    const start = (e: TouchEvent) => {
      if (!phone()) return;
      const t = e.target as HTMLElement;
      scroller = t.closest("[data-sheet-scroll]") as HTMLElement | null;
      eligible = !!t.closest("[data-sheet-handle]") || !!scroller;
      startY = e.touches[0].clientY;
      startT = Date.now();
      dy = 0;
      dragging = false;
      handled = false;
    };
    const move = (e: TouchEvent) => {
      if (!eligible) return;
      const y = e.touches[0].clientY - startY;
      const ex = expandRef.current;
      if (ex && !dragging) {
        // Swipe up opens the sheet all the way; a pull down from the top brings it back before it closes
        if (handled) return;
        if (!ex.expanded && y < -24) { handled = true; ex.onExpand(); e.preventDefault(); return; }
        if (ex.expanded && y > 24 && (!scroller || scroller.scrollTop <= 0)) { handled = true; ex.onCollapse(); e.preventDefault(); return; }
        if (ex.expanded) return;
      }
      if (!dragging) {
        // Only a downward pull starts a drag, and only when a list inside is at its very top
        if (y > 6 && (!scroller || scroller.scrollTop <= 0)) { dragging = true; el.style.transition = "none"; el.style.animation = "none"; }
        else return;
      }
      dy = Math.max(0, y);
      e.preventDefault();
      el.style.transform = `translateY(${dy}px)`;
      if (backdrop.current) backdrop.current.style.opacity = String(Math.max(0, 1 - dy / 420));
    };
    const end = () => {
      if (!dragging) return;
      dragging = false;
      const velocity = dy / Math.max(1, Date.now() - startT);
      el.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
      if (dy > 110 || velocity > 0.6) {
        el.style.transform = "translateY(100%)";
        if (backdrop.current) { backdrop.current.style.transition = "opacity 0.2s"; backdrop.current.style.opacity = "0"; }
        setTimeout(() => closeRef.current(), 190);
      } else {
        el.style.transform = "translateY(0)";
        if (backdrop.current) { backdrop.current.style.transition = "opacity 0.2s"; backdrop.current.style.opacity = "1"; }
      }
    };

    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      window.removeEventListener("keydown", onKey);
    };
  }, [sheet, backdrop, active]);

}

// A sheet that rises from the bottom on phones and is a card on desktop.
// The grab handle at the top works: drag it down to close. Dragging down from a list that is already scrolled
// to the top closes it too. Pulling a sheet down never refreshes the page.
export default function BottomSheet({ onClose, children, className = "", desktopClass = "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[400px]", z = 150, dim = true, blurBackdrop = false, expand }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  useSheetDrag(sheet, backdrop, onClose, true, expand);
  // Tapping outside slides the sheet away before it is removed
  const [closing, setClosing] = useState(false);
  const closeSoft = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 250);
  };

  return (
    <div data-overlay className="fixed inset-0 touch-nosel overscroll-contain" style={{ zIndex: z }} onClick={closeSoft}>
      <div ref={backdrop} className={`absolute inset-0 ${closing ? "anim-scrim-out" : "anim-fade"} ${dim ? "bg-black/50" : "bg-black/50 md:bg-transparent"} ${blurBackdrop ? "community-tray-backdrop" : ""}`} />
      <div
        ref={sheet}
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 md:inset-x-auto ${desktopClass.includes("md:bottom-") ? "" : "md:bottom-auto"} flex flex-col rounded-t-3xl md:rounded-3xl shadow-2xl overflow-hidden ${closing ? "anim-sheet-out" : "anim-sheet"} overscroll-contain tray-surface ${desktopClass} ${className}`}
      >
        <div data-sheet-handle className="md:hidden shrink-0 h-8 flex items-center justify-center touch-none cursor-grab" aria-hidden>
          <span className="w-11 h-1.5 rounded-full bg-current opacity-25" />
        </div>
        {children}
      </div>
    </div>
  );
}

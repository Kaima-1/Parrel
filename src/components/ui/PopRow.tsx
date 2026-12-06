"use client";

import { useRef } from "react";
import { iconFor } from "@/lib/popupIcons";

interface Props {
  label: string;
  /** Kept so older call sites still compile. Buttons never show an explanation line under their label. */
  hint?: string;
  /** SVG path data for a 24px outline icon */
  icon?: string;
  danger?: boolean;
  /** Centered text, used by confirmation popups */
  center?: boolean;
  /** Confirmation popups show text only, no icon */
  noIcon?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * One option in any popup: just the label (and an icon). No explanation under it, no divider lines.
 * Rows light up while pressed. Every sheet, menu and confirmation in the app uses this row.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function PopRow({ label, hint: _hint, icon, danger = false, center = false, noIcon = false, disabled = false, onClick }: Props) {
  // A tap acts the moment the finger lifts (no waiting for the browser's click, which could be swallowed while a menu was opening).
  // The click that follows is ignored; a keyboard or mouse click still works on its own.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const firedAt = useRef(0);
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => { down.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY, t: Date.now() }; }}
      onPointerUp={(e) => {
        const d = down.current; down.current = null;
        if (!d || disabled || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || Date.now() - d.t > 600) return;
        firedAt.current = Date.now();
        onClick();
      }}
      onPointerCancel={() => { down.current = null; }}
      onClick={(e) => { if (Date.now() - firedAt.current < 700) { e.preventDefault(); return; } onClick(); }}
      className={`pop-row w-full min-h-[46px] px-4 py-1.5 rounded-[16px] flex items-center ${center ? "justify-center gap-2.5 text-center" : "gap-4 text-left"} active:bg-black/[0.06] dark:active:bg-white/[0.09] md:hover:bg-black/[0.04] dark:md:hover:bg-white/[0.06] disabled:opacity-40 transition-colors ${danger ? "text-red-500" : ""}`}
    >
      {!noIcon && <svg className="w-[21px] h-[21px] shrink-0 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={icon || iconFor(label)} /></svg>}
      <span className={`min-w-0 ${center ? "flex-none max-w-[80%]" : "flex-1"} block text-[16px] leading-tight font-semibold truncate`}>{label}</span>
    </button>
  );
}

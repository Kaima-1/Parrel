"use client";

import { useRef } from "react";
import { haptics } from "@/lib/haptics";
import { fromIosTick } from "@/lib/iosTick";
import { iconFor } from "@/lib/popupIcons";

interface Props {
  label: string;
  /** Kept so older call sites still compile. Buttons never show an explanation line under their label. */
  hint?: string;
  /** SVG path data for a 24px outline icon */
  icon?: string;
  iconNode?: React.ReactNode;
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
export default function PopRow({ label, hint: _hint, icon, iconNode, danger = false, center = false, noIcon = false, disabled = false, onClick }: Props) {
  // A tap on a phone acts the moment the finger lifts, and that touch is cancelled (preventDefault) so the browser never sends the
  // follow-up click. Without that, a popup that closes on tap lets the click fall through to whatever sits underneath it,
  // for example the message box, which then opened the keyboard. Mouse and keyboard still use the normal click.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const firedAt = useRef(0);
  // Every row in every popup ticks, including the action sheet a long press opens
  const fire = () => { haptics.select(); onClick(); };
  return (
    <button
      type="button"
      disabled={disabled}
      onTouchStart={(e) => { const t = e.touches[0]; down.current = t ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }}
      onTouchEnd={(e) => {
        const d = down.current; down.current = null;
        const t = e.changedTouches[0];
        if (!d || !t || disabled) return;
        if (Math.hypot(t.clientX - d.x, t.clientY - d.y) > 10 || Date.now() - d.t > 600) return;
        // On iPhone the finger sits on a hidden switch. Letting this touch through is what makes the row tick,
        // and the click that follows closes the popup, so nothing falls through to the page underneath.
        if (fromIosTick(e.target)) return;
        if (e.cancelable) e.preventDefault();
        firedAt.current = Date.now();
        fire();
      }}
      onTouchCancel={() => { down.current = null; }}
      onClick={(e) => { if (Date.now() - firedAt.current < 700) { e.preventDefault(); return; } fire(); }}
      className={`pop-row w-full min-h-[46px] px-4 py-1.5 rounded-[16px] flex items-center ${center ? "justify-center gap-2.5 text-center" : "gap-4 text-left"} active:bg-black/[0.06] dark:active:bg-white/[0.09] md:hover:bg-black/[0.04] dark:md:hover:bg-white/[0.06] disabled:opacity-40 transition-colors ${danger ? "text-red-500" : ""}`}
    >
      {!noIcon && (iconNode || <svg className="w-[21px] h-[21px] shrink-0 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={icon || iconFor(label)} /></svg>)}
      <span className={`min-w-0 ${center ? "flex-none max-w-[80%]" : "flex-1"} block text-[16px] leading-tight font-semibold truncate`}>{label}</span>
    </button>
  );
}

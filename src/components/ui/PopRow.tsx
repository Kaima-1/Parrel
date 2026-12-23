"use client";

import { haptics } from "@/lib/haptics";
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
  // Every row in every popup ticks, including the action sheet a long press opens
  const fire = () => { haptics.select(); onClick(); };
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={fire}
      className={`pop-row w-full min-h-[46px] px-4 py-1.5 rounded-[16px] flex items-center ${center ? "justify-center gap-2.5 text-center" : "gap-4 text-left"} active:bg-black/[0.06] dark:active:bg-white/[0.09] md:hover:bg-black/[0.04] dark:md:hover:bg-white/[0.06] disabled:opacity-40 transition-colors ${danger ? "text-red-500" : ""}`}
    >
      {!noIcon && (iconNode || <svg className="w-[21px] h-[21px] shrink-0 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={icon || iconFor(label)} /></svg>)}
      <span className={`min-w-0 ${center ? "flex-none max-w-[80%]" : "flex-1"} block text-[16px] leading-tight font-semibold truncate`}>{label}</span>
    </button>
  );
}

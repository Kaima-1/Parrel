"use client";

import { hintFor } from "@/lib/popupHints";

interface Props {
  label: string;
  /** The small line under the label. When left out it comes from lib/popupHints, pass hint="" to show none. */
  hint?: string;
  /** SVG path data for a 24px outline icon */
  icon?: string;
  danger?: boolean;
  /** Centered text, used by confirmation popups */
  center?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * One option in any popup: a label with a small explanation under it. No divider lines, the rows are
 * separated by space and light up while pressed. Every sheet, menu and confirmation in the app uses this row.
 */
export default function PopRow({ label, hint, icon, danger = false, center = false, disabled = false, onClick }: Props) {
  const line = hint === undefined ? hintFor(label) : hint;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`pop-row w-full min-h-[52px] px-4 py-2 rounded-[20px] flex items-center gap-3.5 ${center ? "justify-center text-center" : "text-left"} active:bg-black/[0.06] dark:active:bg-white/[0.09] md:hover:bg-black/[0.04] dark:md:hover:bg-white/[0.06] disabled:opacity-40 transition-colors ${danger ? "text-red-500" : ""}`}
    >
      {icon && (
        <svg className="w-[22px] h-[22px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={icon} /></svg>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] leading-tight font-semibold truncate">{label}</span>
        {line && <span className={`block mt-0.5 text-[12.5px] leading-snug font-medium ${danger ? "text-red-400/80" : "text-gray-500"}`}>{line}</span>}
      </span>
    </button>
  );
}

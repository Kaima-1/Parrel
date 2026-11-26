"use client";

interface Props {
  label: string;
  /** Kept so older call sites still compile. Buttons never show an explanation line under their label. */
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
 * One option in any popup: just the label (and an icon). No explanation under it, no divider lines.
 * Rows light up while pressed. Every sheet, menu and confirmation in the app uses this row.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function PopRow({ label, hint: _hint, icon, danger = false, center = false, disabled = false, onClick }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`pop-row w-full min-h-[50px] px-4 py-2 rounded-[18px] flex items-center gap-3.5 ${center ? "justify-center text-center" : "text-left"} active:bg-black/[0.06] dark:active:bg-white/[0.09] md:hover:bg-black/[0.04] dark:md:hover:bg-white/[0.06] disabled:opacity-40 transition-colors ${danger ? "text-red-500" : ""}`}
    >
      {icon && (
        <svg className="w-[22px] h-[22px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={icon} /></svg>
      )}
      <span className="min-w-0 flex-1 block text-[16px] leading-tight font-semibold truncate">{label}</span>
    </button>
  );
}

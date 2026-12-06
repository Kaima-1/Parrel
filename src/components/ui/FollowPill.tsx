"use client";

interface Props {
  on: boolean;
  busy?: boolean;
  onClick: () => void;
  /** Fill the width it is given (suggestion cards) */
  block?: boolean;
  /** md is the profile size, sm sits in lists and trays */
  size?: "md" | "sm";
  /** Words when not following, for example "Follow back" */
  label?: string;
  /** tick: folds into a round tick button (profiles). text: stays a pill and changes to "Following" (stores). */
  mode?: "tick" | "text";
}

const SOFT = "!shadow-[0_4px_10px_-9px_var(--accent)]";

/**
 * The one follow button used everywhere: an accent pill that folds into a tick circle when you follow, with the same
 * motion on every page. Stores use mode="text", where the pill reads "Following" instead of showing a tick.
 */
export default function FollowPill({ on, busy, onClick, block = false, size = "md", label = "Follow", mode = "tick" }: Props) {
  const long = label.length > 6;
  const sm = size === "sm";
  const offW = sm ? (long ? "!w-[96px]" : "!w-[76px]") : long ? "!w-[104px]" : "!w-[80px]";
  const onW = mode === "text" ? (sm ? "!w-[96px]" : "!w-[108px]") : sm ? "!w-8" : block ? "!w-8" : "";
  const h = block || sm ? "!h-8" : "";
  const cls = ["fpill", SOFT, block ? "fpill-block" : "", mode === "text" ? "fpill-text" : "", h, sm ? "!text-[13px]" : "", on ? `on ${onW}` : block ? "" : offW].filter(Boolean).join(" ");
  return (
    <button type="button" onClick={onClick} disabled={busy} aria-pressed={on} aria-label={on ? "Following. Tap to unfollow" : label} className={cls}>
      <span className="f-label">{label}</span>
      {mode === "text"
        ? <span className="f-on">Following</span>
        : <span className="f-tick"><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M5 13l4 4L19 7" /></svg></span>}
    </button>
  );
}

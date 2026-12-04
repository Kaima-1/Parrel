"use client";

/**
 * Caption length as a thin horizontal bar. It fills as the text grows, turns amber near the limit and red at the end.
 * The number only appears when there is little room left, so the toolbar never wraps.
 */
export default function CharMeter({ used, max }: { used: number; max: number }) {
  const left = max - used;
  const pct = Math.min(100, Math.max(0, (used / max) * 100));
  const state = left <= 20 ? "over" : left <= Math.round(max * 0.1) ? "warn" : "ok";
  return (
    <span className="ml-auto flex items-center gap-2 shrink-0" role="progressbar" aria-label="Caption length" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used}>
      {left <= Math.round(max * 0.1) && (
        <span className={`text-[12px] font-bold tabular-nums leading-none ${state === "over" ? "text-red-500" : "text-amber-500"}`}>{left}</span>
      )}
      <span className="char-meter" data-state={state}><span style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

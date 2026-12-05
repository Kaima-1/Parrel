"use client";

/**
 * Caption length as a small ring (22px). It fills as the text grows, turns amber near the limit and red at the end.
 * The number only appears inside a larger ring when there is little room left, so the toolbar never grows or wraps.
 */
export default function CharMeter({ used, max }: { used: number; max: number }) {
  const left = max - used;
  const near = left <= Math.round(max * 0.1);
  const state = left <= 20 ? "over" : near ? "warn" : "ok";
  const frac = Math.min(1, Math.max(0, used / max));
  const R = 9, C = 2 * Math.PI * R;
  const color = state === "over" ? "#ef4444" : state === "warn" ? "#f59e0b" : "var(--accent)";
  return (
    <span className="ml-auto flex items-center justify-center shrink-0 w-[30px] h-[30px] relative" role="progressbar" aria-label="Caption length" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used}>
      <svg viewBox="0 0 24 24" className="w-[26px] h-[26px] -rotate-90">
        <circle cx="12" cy="12" r={R} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={2.6} />
        <circle cx="12" cy="12" r={R} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: "stroke-dashoffset .15s ease, stroke .2s ease" }} />
      </svg>
      {near && <span className={`absolute inset-0 flex items-center justify-center text-[9.5px] font-extrabold tabular-nums leading-none ${state === "over" ? "text-red-500" : "text-amber-500"}`}>{left}</span>}
    </span>
  );
}

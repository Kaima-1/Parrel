"use client";

import { TIMER_OPTIONS, ViewMode } from "@/features/chat/media/types";

interface Props {
  mode: ViewMode;
  seconds: number;
  onChange: (mode: ViewMode, seconds: number) => void;
  dark?: boolean;
  /** Videos cannot use the timer, only keep in chat or view once */
  allowTimer?: boolean;
  /** Timer choices open above the button instead of pushing the layout down */
  floating?: boolean;
}

const ICONS: Record<ViewMode, string> = {
  keep: "M5 13l4 4L19 7",
  once: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  timer: "M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
};

// One button that changes between keep in chat, view once and timer each time it is tapped
export default function ViewModePicker({ mode, seconds, onChange, dark = false, allowTimer = true, floating = false }: Props) {
  const modes: ViewMode[] = allowTimer ? ["keep", "once", "timer"] : ["keep", "once"];
  const current: ViewMode = modes.includes(mode) ? mode : "keep";
  const next = () => onChange(modes[(modes.indexOf(current) + 1) % modes.length], seconds);
  const label = current === "keep" ? "Keep in chat" : current === "once" ? "View once" : `Timer ${seconds}s`;
  const hint = current === "keep" ? "Stays in chat" : current === "once" ? "Opens once" : "Closes itself";
  const base = dark ? "bg-white/15 text-white" : "bg-gray-100 dark:bg-[#191947] text-gray-900 dark:text-white";
  const on = dark ? "bg-white text-black" : "bg-black text-white dark:bg-white dark:text-black";

  return (
    <div className={`min-w-0 ${floating ? "relative" : ""}`}>
      <button type="button" onClick={next} aria-label={`View option: ${label}. Tap to change.`} className={`h-12 pl-3.5 pr-4 rounded-full inline-flex max-w-full items-center gap-2.5 text-left active:scale-[0.97] transition ${current === "keep" ? base : on}`}>
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d={ICONS[current]} /></svg>
        <span className="min-w-0 leading-tight">
          <span className="block text-sm font-bold truncate">{label}</span>
          <span className="block text-[11px] opacity-70 truncate">{hint}</span>
        </span>
      </button>
      {current === "timer" && (
        <div className={`flex items-center gap-2 anim-fade ${floating ? "absolute bottom-full mb-2 left-0 p-1.5 rounded-full bg-neutral-900 border border-white/10 shadow-xl" : "mt-2"}`}>
          {TIMER_OPTIONS.map((s) => (
            <button key={s} type="button" onClick={() => onChange("timer", s)} className={`px-3 py-1 rounded-full text-xs font-bold ${seconds === s ? on : base}`}>{s}s</button>
          ))}
        </div>
      )}
    </div>
  );
}

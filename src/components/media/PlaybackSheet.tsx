"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";

export const PLAYBACK_SPEEDS = [0.5, 1, 1.5, 2];

interface Props {
  rate: number;
  onRate: (r: number) => void;
  autoScroll: boolean;
  onAutoScroll: (on: boolean) => void;
  muted: boolean;
  onMuted: (on: boolean) => void;
  onClearDisplay: () => void;
  onClose: () => void;
}

const ICON = {
  speed: "M1.5 7.27A1.8 1.8 0 0 1 4.43 5.87L10.28 10.6A1.8 1.8 0 0 1 10.28 13.4L4.43 18.13A1.8 1.8 0 0 1 1.5 16.73zM13 7.27A1.8 1.8 0 0 1 15.93 5.87L21.78 10.6A1.8 1.8 0 0 1 21.78 13.4L15.93 18.13A1.8 1.8 0 0 1 13 16.73z",
  next: "M19 14l-7 7m0 0l-7-7m7 7V3",
  soundOn: "M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07",
  soundOff: "M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6",
  clear: "M4 8V7a3 3 0 013-3h1M4 16v1a3 3 0 003 3h1m8-16h1a3 3 0 013 3v1m-4 12h1a3 3 0 003-3v-1",
};

/**
 * Playback options for a video: one compact glass card, a single line per option (icon, name, control), nothing explained.
 * Speed is one pill of four steps. Sound shows what tapping will do: Mute while it is on, Unmute while it is off.
 */
export default function PlaybackSheet({ rate, onRate, autoScroll, onAutoScroll, muted, onMuted, onClearDisplay, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const icon = (d: string) => (
    <svg className="w-[22px] h-[22px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>
  );
  const row = "w-full flex items-center gap-3.5 px-3.5 min-h-[52px] rounded-full text-left active:bg-black/5 dark:active:bg-white/5";
  const name = "flex-1 min-w-0 text-[16px] font-semibold truncate";

  return createPortal(
    <div data-popup className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label="Playback" onClick={onClose}>
      <div className="absolute inset-0 anim-fade scrim-plain" />
      <div className="relative w-full max-w-[360px] anim-tray md:anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="glass-pop rounded-[26px] p-1.5 shadow-2xl">
          <div className={row}>
            {icon(ICON.speed)}
            <span className={name}>Speed</span>
            <span className="flex shrink-0 p-[3px] rounded-full bg-black/[0.07] dark:bg-white/10" role="radiogroup" aria-label="Speed">
              {PLAYBACK_SPEEDS.map((r) => (
                <button key={r} role="radio" aria-checked={rate === r} onClick={() => { haptics.select(); onRate(r); }}
                  className={`h-8 min-w-[42px] px-1.5 rounded-full text-[13px] font-bold tabular-nums transition-colors ${rate === r ? "bg-[var(--accent)] text-white shadow" : "opacity-75"}`}>
                  {r}x
                </button>
              ))}
            </span>
          </div>
          <button onClick={() => { haptics.select(); onAutoScroll(!autoScroll); }} role="switch" aria-checked={autoScroll} className={row}>
            {icon(ICON.next)}<span className={name}>Auto-scroll</span>
            <span className={`relative w-[46px] h-[28px] rounded-full shrink-0 transition-colors duration-200 ${autoScroll ? "bg-[var(--accent)]" : "bg-gray-400/50"}`}>
              <span className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow transition-all duration-200 ${autoScroll ? "left-[21px]" : "left-[3px]"}`} />
            </span>
          </button>
          <button onClick={() => { haptics.select(); onMuted(!muted); }} className={row}>
            {icon(muted ? ICON.soundOff : ICON.soundOn)}<span className={name}>{muted ? "Unmute" : "Mute"}</span>
          </button>
          <button onClick={() => { haptics.select(); onClose(); onClearDisplay(); }} className={row}>
            {icon(ICON.clear)}<span className={name}>Clear display</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

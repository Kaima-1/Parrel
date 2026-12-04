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
  speed: "M13 10V3L4 14h7v7l9-11h-7z",
  next: "M19 14l-7 7m0 0l-7-7m7 7V3",
  sound: "M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M11 5L6 9H2v6h4l5 4V5z",
  clear: "M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2m8-16h2a2 2 0 012 2v2m-4 12h2a2 2 0 002-2v-2",
};

/**
 * Playback options for a video, in the same glass as every other Parrel popup: one card, no divider lines, no Cancel
 * (tap outside to close), and a small line under every label. The switches change at once and the card stays open.
 */
export default function PlaybackSheet({ rate, onRate, autoScroll, onAutoScroll, muted, onMuted, onClearDisplay, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const icon = (d: string) => (
    <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-black/[0.06] dark:bg-white/10 border border-black/5 dark:border-white/10">
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>
    </span>
  );
  const label = (title: string, hint: string) => (
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-[16px] font-semibold leading-tight">{title}</span>
      <span className="block text-[12.5px] opacity-60 leading-snug">{hint}</span>
    </span>
  );
  const sw = (on: boolean) => (
    <span className={`relative w-[50px] h-[30px] rounded-full shrink-0 transition-colors ${on ? "bg-[var(--accent)]" : "bg-gray-400/50"}`}>
      <span className={`absolute top-[3px] w-6 h-6 rounded-full bg-white shadow transition-all ${on ? "left-[23px]" : "left-[3px]"}`} />
    </span>
  );

  return createPortal(
    <div data-popup className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label="Playback" onClick={onClose}>
      <div className="absolute inset-0 anim-fade scrim-plain" />
      <div className="relative w-full max-w-[340px] anim-tray md:anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="glass-pop rounded-[30px] p-3 shadow-2xl">
          <p className="px-2 pt-1 pb-2 text-center text-[13px] font-semibold opacity-60">Playback</p>

          <div className="px-2 pb-3">
            <div className="flex items-center gap-3 mb-2.5">{icon(ICON.speed)}{label("Speed", "How fast this video plays")}</div>
            <div className="grid grid-cols-4 gap-2">
              {PLAYBACK_SPEEDS.map((r) => (
                <button key={r} onClick={() => { haptics.select(); onRate(r); }} aria-pressed={rate === r}
                  className={`h-11 rounded-full text-[15px] font-bold tabular-nums press border ${rate === r ? "bg-[var(--accent)] text-white border-white/20" : "bg-black/[0.06] dark:bg-white/10 border-black/5 dark:border-white/10"}`}>
                  {r}×
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => { haptics.select(); onAutoScroll(!autoScroll); }} role="switch" aria-checked={autoScroll} className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl active:bg-black/5 dark:active:bg-white/5">
            {icon(ICON.next)}{label("Auto-scroll", "Go to the next video when this one ends")}{sw(autoScroll)}
          </button>
          <button onClick={() => { haptics.select(); onMuted(!muted); }} role="switch" aria-checked={!muted} className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl active:bg-black/5 dark:active:bg-white/5">
            {icon(ICON.sound)}{label("Sound", "Turn the sound of videos on or off")}{sw(!muted)}
          </button>
          <button onClick={() => { haptics.select(); onClose(); onClearDisplay(); }} className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl active:bg-black/5 dark:active:bg-white/5">
            {icon(ICON.clear)}{label("Clear display", "Hide the buttons and show only the video")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

export const fmtTime = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/**
 * One seek bar for every video in the app. The rail, the fill and the knob live in the same box,
 * so the knob is always centred on the bar. Dragging pauses the video and carries on playing when you let go.
 * Time labels sit on both sides and update without redrawing anything else.
 */
export default function SeekBar({ video, active = true, light = false, className = "", showTimes = true, onDrag }: { video: HTMLVideoElement | null; active?: boolean; light?: boolean; className?: string; showTimes?: boolean; onDrag?: (on: boolean) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  const resume = useRef(false);
  const [drag, setDrag] = useState(false);
  const [duration, setDuration] = useState(0);

  const paint = (ratio: number, t: number) => {
    const w = `${Math.min(100, Math.max(0, ratio * 100))}%`;
    if (fill.current) fill.current.style.width = w;
    if (knob.current) knob.current.style.left = w;
    if (now.current) now.current.textContent = fmtTime(t);
  };

  useEffect(() => {
    if (!video || !active) return;
    setDuration(video.duration || 0);
    const meta = () => setDuration(video.duration || 0);
    video.addEventListener("loadedmetadata", meta);
    video.addEventListener("durationchange", meta);
    let raf = 0;
    const tick = () => {
      if (!dragging.current && video.duration) paint(video.currentTime / video.duration, video.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); video.removeEventListener("loadedmetadata", meta); video.removeEventListener("durationchange", meta); };
  }, [video, active]);

  const seek = (clientX: number) => {
    const el = bar.current;
    if (!video || !el || !video.duration) return;
    const r = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const t = ratio * video.duration;
    if (typeof (video as any).fastSeek === "function") (video as any).fastSeek(t); else video.currentTime = t;
    paint(ratio, t);
  };

  const down = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragging.current = true;
    resume.current = !!video && !video.paused;
    video?.pause();
    setDrag(true);
    onDrag?.(true);
    haptics.tap();
    seek(e.clientX);
  };
  const up = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setDrag(false);
    onDrag?.(false);
    if (video && resume.current) video.play().catch(() => {});
  };

  return (
    <div className={`flex items-center gap-2.5 min-w-0 flex-1 ${className}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      {showTimes && <span ref={now} className="text-[12px] tabular-nums w-9 shrink-0 opacity-80">0:00</span>}
      <div
        ref={bar}
        data-drag={drag ? 1 : 0}
        className="seek-bar"
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={(e) => { if (dragging.current) seek(e.clientX); }}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(e) => { if (!video) return; if (e.key === "ArrowRight") video.currentTime += 5; if (e.key === "ArrowLeft") video.currentTime -= 5; }}
      >
        <div className="seek-rail" data-light={light ? 1 : 0}>
          <div ref={fill} className="seek-fill" />
          <span ref={knob} className="seek-knob" />
        </div>
      </div>
      {showTimes && <span className="text-[12px] tabular-nums w-9 shrink-0 text-right opacity-80">{fmtTime(duration)}</span>}
    </div>
  );
}

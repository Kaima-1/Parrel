"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";

const fmt2 = (s: number) => { if (!isFinite(s) || s < 0) s = 0; return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`; };

export const fmtTime = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/**
 * One seek bar for every video in the app. The rail, the fill and the knob live in the same box,
 * so the knob is always centred on the bar. Dragging pauses the video and carries on playing when you let go.
 * Time labels sit on both sides and update without redrawing anything else.
 */
export default function SeekBar({ video, active = true, light = false, className = "", showTimes = true, onDrag, line = false }: { line?: boolean; video: HTMLVideoElement | null; active?: boolean; light?: boolean; className?: string; showTimes?: boolean; onDrag?: (on: boolean) => void }) {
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
    if (now.current) now.current.textContent = line ? fmt2(t) : fmtTime(t);
    if (bar.current) {
      bar.current.setAttribute("aria-valuenow", String(Math.round(t)));
      bar.current.setAttribute("aria-valuetext", line ? fmt2(t) : fmtTime(t));
    }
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

  if (line) {
    // The dock version: a thin line across the whole width with no times at either end. While you drag, the time shows big in the middle.
    return (
      <div className={`relative w-full ${className}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <div
          ref={bar}
          data-drag={drag ? 1 : 0}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={0}
          aria-valuetext="0:00"
          tabIndex={0}
          className="relative w-full h-[24px] -mt-[12px] flex items-center touch-none cursor-pointer"
          onPointerDown={down}
          onPointerMove={(e) => { if (dragging.current) seek(e.clientX); }}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => { if (!video) return; if (e.key === "ArrowRight") video.currentTime += 5; if (e.key === "ArrowLeft") video.currentTime -= 5; }}
        >
          <div className="relative w-full transition-[height] duration-150" style={{ height: drag ? 6 : 3, background: "rgba(255,255,255,.28)" }}>
            <div ref={fill} className="absolute inset-y-0 left-0 bg-white" style={{ width: 0 }} />
            <span ref={knob} className="absolute top-1/2 w-3.5 h-3.5 -ml-[7px] -translate-y-1/2 rounded-full bg-white shadow-md" style={{ left: 0, opacity: drag ? 1 : 0 }} />
          </div>
        </div>
        {drag && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[800] pointer-events-none flex items-center justify-center">
            <div className="text-[46px] font-extrabold tabular-nums tracking-tight text-white" style={{ textShadow: "0 2px 16px rgba(0,0,0,.65)" }}>
              <span ref={now}>00:00</span><span className="opacity-60 mx-3">/</span><span className="opacity-60">{fmt2(duration)}</span>
            </div>
          </div>,
          document.body
        )}
      </div>
    );
  }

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
        aria-valuenow={0}
        aria-valuetext="0:00"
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

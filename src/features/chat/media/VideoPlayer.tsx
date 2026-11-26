"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import SeekBar from "@/components/media/SeekBar";
import { localSync } from "@/lib/mediaCache";
import { formatDuration } from "@/features/chat/media/types";

interface Props {
  src: string;
  autoPlay?: boolean;
  className?: string;
  onEnded?: () => void;
  /** Hide the progress bar and fullscreen (used for timed media) */
  minimal?: boolean;
}

// Our own video controls, so there is no browser default player
export default function VideoPlayer({ src, autoPlay = false, className = "", onEnded, minimal = false }: Props) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [el, setEl] = useState<HTMLVideoElement | null>(null);
  const setRef = useCallback((v: HTMLVideoElement | null) => { ref.current = v; setEl(v); }, []);
  // The source is chosen once: the device copy when there is one, otherwise the link. It never swaps while playing
  // (swapping the source mid-play is what made videos restart and stutter), and no second download runs beside it.
  const [local] = useState<string>(() => localSync(src) ?? src);
  const [waiting, setWaiting] = useState(false);
  const failed = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showUi, setShowUi] = useState(true);
  const hideTimer = useRef<any>(null);

  const poke = () => {
    setShowUi(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowUi(false), 2500);
  };

  useEffect(() => { if (autoPlay) ref.current?.play().catch(() => {}); }, [autoPlay]);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
    poke();
  };
  // Only one video plays at a time in the chat
  useEffect(() => {
    const other = (e: Event) => { if ((e as CustomEvent).detail !== ref.current) ref.current?.pause(); };
    window.addEventListener("parrel:chat-video-play", other);
    return () => window.removeEventListener("parrel:chat-video-play", other);
  }, []);

  const fullscreen = () => {
    const v = ref.current as any;
    if (!v) return;
    (v.requestFullscreen || v.webkitEnterFullscreen || v.webkitRequestFullscreen)?.call(v);
  };

  return (
    <div className={`relative bg-black overflow-hidden select-none ${className}`} onMouseMove={poke} onClick={toggle}>
      <video
        ref={setRef}
        src={local.startsWith("blob:") ? local : `${local}#t=0.001`}
        playsInline
        muted={muted}
        preload={autoPlay ? "auto" : "metadata"}
        className="w-full h-full object-contain"
        onPlay={() => { setPlaying(true); poke(); window.dispatchEvent(new CustomEvent("parrel:chat-video-play", { detail: ref.current })); }}
        onPlaying={() => setWaiting(false)}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onCanPlayThrough={() => setWaiting(false)}
        disablePictureInPicture
        onError={(e) => { if (!failed.current) { failed.current = true; const v = e.currentTarget; const t = v.currentTime; v.load(); v.currentTime = t; } }}
        onPause={() => { setPlaying(false); setShowUi(true); }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => { setPlaying(false); setShowUi(true); onEnded?.(); }}
      />

      {waiting && playing && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="w-10 h-10 rounded-full border-[3px] border-white/30 border-t-white animate-spin" /></div>}
      {!playing && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center anim-pop">
            <svg className="w-8 h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </div>
      )}

      <div onClick={(e) => e.stopPropagation()} className={`absolute inset-x-0 bottom-0 px-3 pb-3 pt-8 bg-gradient-to-t from-black/70 to-transparent flex items-center gap-3 transition-opacity duration-300 ${showUi || !playing ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="text-white p-1">
          {playing ? <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
        </button>
        {!minimal && (
          <SeekBar video={el} showTimes={false} className="text-white" />
        )}
        <span className="text-white text-xs tabular-nums shrink-0 w-[72px] text-center">{formatDuration(time)} / {formatDuration(duration)}</span>
        <button onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} className="text-white p-1">
          {muted ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l4-4m0 4l-4-4" /></svg> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>}
        </button>
        {!minimal && <button onClick={fullscreen} aria-label="Fullscreen" className="text-white p-1"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" /></svg></button>}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { setMuted, useMuted } from "@/lib/videoPrefs";

export const SpeakerIcon = ({ muted, className = "w-4 h-4" }: { muted: boolean; className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H3v6h3l5 4V5z" />
    {muted ? <path d="M16 9.5l5 5m0-5l-5 5" /> : <><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" /></>}
  </svg>
);

/**
 * A video inside a post: no player controls. It plays by itself, muted, while it is on screen,
 * and only offers a mute button. Tapping it opens the full screen viewer.
 */
export default function PostVideo({ src, onOpen, onMeta }: { src: string; onOpen: () => void; onMeta?: (w: number, h: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const muted = useMuted();
  // The file is only requested once the video is close to the screen, so videos far down a feed cost nothing
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => { if (ref.current) ref.current.muted = muted; }, [muted]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const play = () => {
      v.muted = muted;
      v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio >= 0.6) play(); else v.pause(); }, { threshold: [0, 0.6, 1] });
    io.observe(v);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);

  return (
    <div ref={wrap} className="absolute inset-0 bg-black cursor-pointer" onClick={onOpen}>
      <video
        ref={ref}
        src={near ? `${src}#t=0.1` : undefined}
        muted
        loop
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => onMeta?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <button
        onClick={(e) => { e.stopPropagation(); setMuted(!muted); }}
        aria-label={muted ? "Unmute" : "Mute"}
        className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center active:scale-90 transition"
      >
        <SpeakerIcon muted={muted} />
      </button>
    </div>
  );
}

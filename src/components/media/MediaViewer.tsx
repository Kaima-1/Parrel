"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { SpeakerIcon } from "@/components/media/PostVideo";
import { feedOrder, formatCount, getFeedPost } from "@/lib/mediaFeed";
import { isVideoUrl } from "@/lib/social";
import { setMuted, useMuted } from "@/lib/videoPrefs";

interface Props { startPostId: string; startIndex: number; onClose: () => void }

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Full screen media viewer.
 * Photos: swipe sideways for the next photo, swipe up or down (or past the first and last photo) to close.
 * Videos: swipe sideways for the next media in the post, swipe up or down to move to the next or previous video post.
 * Swiping in a direction with nothing to show closes it.
 */
export default function MediaViewer({ startPostId, startIndex, onClose }: Props) {
  const [postId, setPostId] = useState(startPostId);
  const [index, setIndex] = useState(startIndex);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [chrome, setChrome] = useState(true);
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ now: 0, total: 0 });
  const muted = useMuted();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);

  const post = getFeedPost(postId);
  const urls = post?.urls || [];
  const current = urls[index];
  const video = !!current && isVideoUrl(current);

  // Video posts in the order they sit on the page, for moving up and down
  const videoPosts = useMemo(() => {
    const ids = feedOrder().filter((id) => getFeedPost(id)?.urls.some(isVideoUrl));
    return ids.includes(startPostId) ? ids : [startPostId];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const goPost = useCallback((dir: 1 | -1) => {
    const at = videoPosts.indexOf(postId);
    const next = videoPosts[at + dir];
    if (!next) return onClose();
    setPostId(next);
    setIndex(Math.max(0, (getFeedPost(next)?.urls || []).findIndex(isVideoUrl)));
    setPaused(false);
  }, [videoPosts, postId, onClose]);

  const goMedia = useCallback((dir: 1 | -1) => {
    const next = index + dir;
    if (next < 0 || next >= urls.length) return onClose();
    setIndex(next);
    setPaused(false);
  }, [index, urls.length, onClose]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goMedia(1);
      else if (e.key === "ArrowLeft") goMedia(-1);
      else if (video && e.key === "ArrowDown") goPost(1);
      else if (video && e.key === "ArrowUp") goPost(-1);
      else if (e.key === " " && video) { e.preventDefault(); toggle(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goMedia, goPost, video, onClose]);

  useEffect(() => { if (videoRef.current) videoRef.current.muted = muted; }, [muted, current]);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setPaused(false); } else { v.pause(); setPaused(true); }
  };

  const down = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    axis.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!axis.current && Math.max(Math.abs(dx), Math.abs(dy)) > 8) axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (axis.current === "x") setDrag({ x: dx, y: 0 });
    else if (axis.current === "y") setDrag({ x: 0, y: dy });
  };
  const up = () => {
    const a = axis.current;
    const { x, y } = drag;
    start.current = null;
    axis.current = null;
    setDrag({ x: 0, y: 0 });
    if (!a) { if (video) toggle(); else setChrome((c) => !c); return; }
    if (a === "x" && Math.abs(x) > 70) goMedia(x < 0 ? 1 : -1);
    else if (a === "y" && Math.abs(y) > 90) { if (video) goPost(y < 0 ? 1 : -1); else onClose(); }
  };

  if (!post || !current) return null;

  const dragFade = Math.max(0.35, 1 - Math.abs(drag.y) / 420);

  return createPortal(
    <div className="fixed inset-0 z-[300] bg-black text-white select-none anim-fade" style={{ opacity: dragFade }}>
      {/* Stage */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ touchAction: "none" }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="absolute inset-0 flex" style={{ transform: `translate3d(calc(${-index * 100}% + ${drag.x}px), ${drag.y}px, 0)`, transition: start.current ? "none" : "transform 220ms ease-out" }}>
          {urls.map((src, i) => (
            <div key={`${postId}-${i}`} className="relative w-full h-full shrink-0 flex items-center justify-center">
              {isVideoUrl(src) ? (
                i === index ? (
                  <video
                    key={src}
                    ref={videoRef}
                    src={src}
                    autoPlay
                    loop
                    playsInline
                    muted={muted}
                    onTimeUpdate={(e) => setTime({ now: e.currentTarget.currentTime, total: e.currentTarget.duration || 0 })}
                    className="max-w-full max-h-full w-full h-full object-contain"
                  />
                ) : <video src={src} muted playsInline preload="metadata" className="max-w-full max-h-full w-full h-full object-contain" />
              ) : (
                <img src={src} alt="" draggable={false} className="max-w-full max-h-full w-full h-full object-contain" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Paused marker */}
      {video && paused && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-20 h-20 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center">
            <svg className="w-9 h-9 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </div>
        </div>
      )}

      {/* Top: close and position */}
      <div className={`absolute top-0 inset-x-0 px-4 pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between transition-opacity ${chrome || video ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/12 backdrop-blur-md flex items-center justify-center active:scale-90 transition">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        {urls.length > 1 && (
          <div className="flex items-center gap-1.5 px-3 h-8 rounded-full bg-white/12 backdrop-blur-md">
            {urls.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/45"}`} />)}
          </div>
        )}
        {video ? (
          <button onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"} className="w-11 h-11 rounded-full bg-white/12 backdrop-blur-md flex items-center justify-center active:scale-90 transition"><SpeakerIcon muted={muted} className="w-5 h-5" /></button>
        ) : <span className="w-11" />}
      </div>

      {/* Desktop arrows */}
      {index > 0 && <button onClick={() => goMedia(-1)} aria-label="Previous" className="hidden md:flex absolute left-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md items-center justify-center"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M15 19l-7-7 7-7" /></svg></button>}
      {index < urls.length - 1 && <button onClick={() => goMedia(1)} aria-label="Next" className="hidden md:flex absolute right-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md items-center justify-center"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M9 5l7 7-7 7" /></svg></button>}
      {video && videoPosts.length > 1 && (
        <div className="hidden md:flex absolute right-5 bottom-40 flex-col gap-2">
          <button onClick={() => goPost(-1)} aria-label="Previous video" className="w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md flex items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 15l7-7 7 7" /></svg></button>
          <button onClick={() => goPost(1)} aria-label="Next video" className="w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md flex items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M19 9l-7 7-7-7" /></svg></button>
        </div>
      )}

      {/* Bottom: who posted it, and the video timeline */}
      <div className={`absolute bottom-0 inset-x-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-opacity ${chrome || video ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <div className="mx-auto max-w-[640px] rounded-3xl bg-black/55 backdrop-blur-xl border border-white/10 p-3.5">
          <div className="flex items-center gap-3">
            <Avatar url={post.author.avatar_url} name={post.author.username} size={40} ring={false} />
            <div className="min-w-0 flex-1">
              <p className="font-extrabold truncate">@{post.author.username || "user"}</p>
              {post.content && <p className="text-sm text-white/80 line-clamp-2 break-words">{post.content}</p>}
            </div>
            <Link href={`/post/${post.id}`} onClick={onClose} className="shrink-0 h-9 px-4 rounded-full bg-white text-black text-sm font-bold flex items-center active:scale-95 transition">Open</Link>
          </div>
          <div className="mt-3 flex items-center gap-5 text-sm font-bold text-white/85">
            <span>{formatCount(post.likes)} likes</span>
            <span>{formatCount(post.comments)} comments</span>
            <span>{formatCount(post.reposts)} reposts</span>
            <span className="ml-auto">{formatCount(post.views)} viewers</span>
          </div>
          {video && time.total > 0 && (
            <div className="mt-3 flex items-center gap-3" onPointerDown={(e) => e.stopPropagation()}>
              <span className="text-xs tabular-nums w-9">{fmtTime(time.now)}</span>
              <div
                className="relative flex-1 h-6 flex items-center cursor-pointer"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  if (videoRef.current && time.total) videoRef.current.currentTime = ((e.clientX - r.left) / r.width) * time.total;
                }}
              >
                <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden"><div className="h-full bg-white rounded-full" style={{ width: `${(time.now / time.total) * 100}%` }} /></div>
              </div>
              <span className="text-xs tabular-nums w-9 text-right">{fmtTime(time.total)}</span>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

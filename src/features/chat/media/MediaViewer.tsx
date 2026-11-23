"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import VideoPlayer from "@/features/chat/media/VideoPlayer";
import { Attachment, ViewMode } from "@/features/chat/media/types";
import { downloadFile } from "@/lib/download";

interface Props {
  items: Attachment[];
  start?: number;
  mode?: ViewMode;
  timerSeconds?: number | null;
  onClose: () => void;
  onGoToMessage?: (messageId: string) => void;
  /** Opens the grid of every photo and video in this chat (the Media tab in Details) */
  onAllMedia?: () => void;
  onShare?: (item: Attachment) => void;
  onReply?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
}

const Ico = ({ d, cls = "w-6 h-6" }: { d: string; cls?: string }) => (
  <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>
);
const PATH = {
  back: "M15 19l-7-7 7-7",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  save: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
  share: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
  reply: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  message: "M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4-.83L3 20l1.3-3.9A7.6 7.6 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  grid: "M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z",
};

// Full screen viewer for photos and videos. Top: who sent it and when. Middle: the media, swipe sideways to move on,
// swipe down to close, double tap to zoom, single tap to hide the controls. Bottom: every photo in the chat, then actions.
// View once and timer media close themselves and cannot be saved or shared.
export default function MediaViewer({ items, start = 0, mode = "keep", timerSeconds, onClose, onGoToMessage, onAllMedia, onShare, onReply, onDelete }: Props) {
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [menu, setMenu] = useState(false);
  const [left, setLeft] = useState(timerSeconds || 0);
  const [note, setNote] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lastTap = useRef(0);
  const strip = useRef<HTMLDivElement>(null);
  const item = items[index];
  const secret = mode !== "keep";
  const meta = item?.meta;

  useEffect(() => {
    if (mode !== "timer" || !timerSeconds) return;
    setLeft(timerSeconds);
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); setTimeout(onClose, 0); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, timerSeconds]);

  const go = useCallback((d: number) => { setZoom(false); setIndex((i) => Math.max(0, Math.min(items.length - 1, i + d))); }, [items.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (menu) setMenu(false); else onClose(); }
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, menu, onClose]);

  // Keep the current thumbnail in the middle of the strip
  useEffect(() => {
    const el = strip.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [index]);

  const flash = (text: string) => { setNote(text); setTimeout(() => setNote(""), 1800); };
  const save = async () => {
    if (!item || secret) return;
    flash("Saving...");
    const r = await downloadFile(item.url, "parrel");
    flash(r === "failed" ? "Could not save" : r === "shared" ? "" : "Saved");
  };

  if (!item) return null;

  const when = meta ? new Date(meta.at).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  const action = (label: string, d: string, fn: () => void, danger = false) => (
    <button onClick={fn} className={`flex-1 flex flex-col items-center gap-1 py-2 min-h-[56px] active:opacity-60 ${danger ? "text-red-400" : "text-white"}`}>
      <Ico d={d} />
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );

  return (
    <div data-viewer className="fixed inset-0 z-[220] bg-[#000011] flex flex-col anim-fade select-none touch-nosel" onContextMenu={secret ? (e) => e.preventDefault() : undefined}>
      {/* Top bar */}
      <div className={`absolute top-0 inset-x-0 z-20 flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-6 bg-gradient-to-b from-black/80 to-transparent text-white transition-opacity duration-200 ${chrome ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <button onClick={onClose} aria-label="Back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-white/15"><Ico d={PATH.back} cls="w-7 h-7" /></button>
        <div className="flex-1 min-w-0 px-1">
          {secret ? (
            <p className="font-semibold">{mode === "once" ? "View once" : `${left}s left`}</p>
          ) : (
            <>
              <p className="font-semibold leading-tight truncate">{meta ? (meta.mine ? "You" : meta.senderName) : "Photo"}</p>
              {when && <p className="text-xs text-white/70 truncate">{when}{items.length > 1 ? ` · ${index + 1} of ${items.length}` : ""}</p>}
            </>
          )}
        </div>
        {!secret && (
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} aria-label="More" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-white/15"><Ico d={PATH.more} cls="w-6 h-6" /></button>
            {menu && (
              <>
                <div className="fixed inset-0" onClick={() => setMenu(false)} />
                <div className="absolute right-0 top-12 w-[286px] rounded-[26px] glass-strong border border-white/10 p-2 shadow-2xl anim-pop text-white" style={{ background: "rgba(10,10,46,.92)" }}>
                  <button onClick={() => { setMenu(false); if (onAllMedia) onAllMedia(); else onClose(); }} className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left active:bg-white/10">
                    <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br from-[#c2305f] to-[#5a001e]"><Ico d={PATH.grid} cls="w-5 h-5" /></span>
                    <span className="min-w-0"><span className="block text-[15px] font-bold leading-tight">Browse everything</span><span className="block text-xs text-white/60 leading-tight mt-0.5">All photos and videos here</span></span>
                  </button>
                  {meta && onGoToMessage && (
                    <button onClick={() => { setMenu(false); onGoToMessage(meta.messageId); }} className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left active:bg-white/10">
                      <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-white/12"><Ico d={PATH.message} cls="w-5 h-5" /></span>
                      <span className="min-w-0"><span className="block text-[15px] font-bold leading-tight">Show in chat</span><span className="block text-xs text-white/60 leading-tight mt-0.5">Jump to where it was sent</span></span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {mode === "timer" && <div className="absolute top-0 inset-x-0 z-30 h-1 bg-white/20"><div className="h-full bg-white transition-all duration-1000 ease-linear" style={{ width: `${timerSeconds ? (left / timerSeconds) * 100 : 0}%` }} /></div>}
      {note && <div className="absolute left-1/2 -translate-x-1/2 px-4 min-h-[40px] flex items-center rounded-full bg-white text-black text-[13.5px] font-semibold z-30 anim-pop shadow-xl" style={{ bottom: !secret && chrome ? (items.length > 1 ? 176 : 112) : 24 }}>{note}</div>}

      {/* The media */}
      <div
        className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const t0 = touch.current; touch.current = null;
          if (!t0 || zoom) return;
          const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
          if (Math.abs(dy) > 110 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose();
          else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        }}
      >
        {item.kind === "video" ? (
          <VideoPlayer key={item.url} src={item.url} autoPlay className="w-full h-full" minimal={secret} onEnded={mode === "once" ? onClose : undefined} />
        ) : (
          <img
            key={item.url}
            src={item.url}
            alt=""
            draggable={false}
            onClick={() => {
              const now = Date.now();
              if (now - lastTap.current < 300) { setZoom((z) => !z); lastTap.current = 0; }
              else { lastTap.current = now; setTimeout(() => { if (lastTap.current === now) { setChrome((c) => !c); lastTap.current = 0; } }, 300); }
            }}
            className={`max-w-full max-h-full object-contain transition-transform duration-300 select-none ${zoom ? "scale-[2.2] cursor-zoom-out" : "cursor-zoom-in"}`}
          />
        )}

        {items.length > 1 && index > 0 && <button onClick={() => go(-1)} aria-label="Previous" className="hidden md:flex absolute left-4 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><Ico d="M15 19l-7-7 7-7" cls="w-5 h-5" /></button>}
        {items.length > 1 && index < items.length - 1 && <button onClick={() => go(1)} aria-label="Next" className="hidden md:flex absolute right-4 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><Ico d="M9 5l7 7-7 7" cls="w-5 h-5" /></button>}
      </div>

      {/* Bottom: every photo in the chat, then the actions */}
      {!secret && (
        <div className={`shrink-0 z-20 bg-gradient-to-t from-black via-black/90 to-transparent pt-4 transition-opacity duration-200 ${chrome ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
          {items.length > 1 && (
            <div ref={strip} className="flex gap-1 px-3 pb-2 overflow-x-auto no-scrollbar">
              {items.map((it, i) => (
                <button key={`${it.url}-${i}`} onClick={() => { setZoom(false); setIndex(i); }} aria-label={`Item ${i + 1}`} className={`relative shrink-0 h-12 rounded-md overflow-hidden transition-all duration-200 ${i === index ? "w-12 ring-2 ring-white" : "w-9 opacity-60"}`}>
                  {it.kind === "video" ? <video src={`${it.url}#t=0.1`} preload="metadata" muted playsInline className="w-full h-full object-cover" /> : <img src={it.url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] max-w-lg mx-auto">
            {onShare && action("Share", PATH.share, () => onShare(item))}
            {action("Save", PATH.save, save)}
            {meta && onReply && action("Reply", PATH.reply, () => onReply(meta.messageId))}
            {meta && onDelete && action("Delete", PATH.trash, () => onDelete(meta.messageId), true)}
          </div>
        </div>
      )}
    </div>
  );
}

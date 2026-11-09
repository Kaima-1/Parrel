"use client";

import { useEffect, useRef, useState } from "react";
import VideoPlayer from "@/features/chat/media/VideoPlayer";
import { Attachment, ViewMode } from "@/features/chat/media/types";
import { downloadFile } from "@/lib/download";

interface Props {
  items: Attachment[];
  start?: number;
  mode?: ViewMode;
  timerSeconds?: number | null;
  onClose: () => void;
}

// Full screen viewer: swipe or use arrows, tap a photo to zoom, our own video controls.
// View once and timer media close themselves and cannot be saved.
export default function MediaViewer({ items, start = 0, mode = "keep", timerSeconds, onClose }: Props) {
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [left, setLeft] = useState(timerSeconds || 0);
  const touchX = useRef<number | null>(null);
  const [saving, setSaving] = useState("");
  const item = items[index];
  const secret = mode !== "keep";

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

  const go = (d: number) => { setZoom(false); setIndex((i) => Math.max(0, Math.min(items.length - 1, i + d))); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-[220] bg-black/95 flex flex-col anim-fade" onContextMenu={secret ? (e) => e.preventDefault() : undefined}>
      <div className="flex items-center justify-between px-4 py-3 text-white shrink-0">
        <button onClick={onClose} aria-label="Close" className="p-2 -ml-2"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        <div className="text-sm font-semibold flex items-center gap-2">
          {mode === "once" && <span className="px-3 py-1 rounded-full bg-white/15">View once</span>}
          {mode === "timer" && <span className="px-3 py-1 rounded-full bg-white/15 tabular-nums">{left}s</span>}
          {items.length > 1 && <span className="opacity-80">{index + 1} / {items.length}</span>}
        </div>
        {!secret && item.kind !== "audio" ? (
          <button
            aria-label="Save to device"
            disabled={saving === "busy"}
            onClick={async () => {
              setSaving("busy");
              const r = await downloadFile(item.url, "stylesphere");
              setSaving(r === "failed" ? "Could not save" : r === "shared" ? "" : "Saved");
              setTimeout(() => setSaving(""), 1800);
            }}
            className="p-2 -mr-2 disabled:opacity-50"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          </button>
        ) : <span className="w-10" />}
      </div>

      {saving && saving !== "busy" && <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-white text-black text-sm font-semibold z-10 anim-pop">{saving}</div>}

      {mode === "timer" && <div className="h-1 bg-white/20 shrink-0"><div className="h-full bg-white transition-all duration-1000 ease-linear" style={{ width: `${timerSeconds ? (left / timerSeconds) * 100 : 0}%` }} /></div>}

      <div
        className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null || zoom) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
          touchX.current = null;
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
            onClick={() => setZoom((z) => !z)}
            className={`max-w-full max-h-full object-contain transition-transform duration-300 select-none ${zoom ? "scale-[2] cursor-zoom-out" : "cursor-zoom-in"}`}
          />
        )}

        {items.length > 1 && index > 0 && <button onClick={() => go(-1)} aria-label="Previous" className="hidden md:flex absolute left-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg></button>}
        {items.length > 1 && index < items.length - 1 && <button onClick={() => go(1)} aria-label="Next" className="hidden md:flex absolute right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>}
      </div>

      {items.length > 1 && (
        <div className="flex justify-center gap-2 py-3 shrink-0">
          {items.map((it, i) => <button key={i} onClick={() => { setZoom(false); setIndex(i); }} aria-label={`Item ${i + 1}`} className={`w-12 h-12 rounded-lg overflow-hidden border-2 ${i === index ? "border-white" : "border-transparent opacity-60"}`}>{it.kind === "video" ? <video src={it.url} muted className="w-full h-full object-cover" /> : <img src={it.url} alt="" className="w-full h-full object-cover" />}</button>)}
        </div>
      )}
    </div>
  );
}

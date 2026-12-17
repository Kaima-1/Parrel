"use client";

import { useEffect, useMemo, useState } from "react";
import { formatBytes, kindFromFile } from "@/features/chat/media/types";
import { clampRatio, bubbleWidth } from "@/lib/mediaShape";

export interface OutboxItem {
  id: string;
  files: File[];
  caption: string;
  /** Upload progress of each file, 0 to 1 */
  progress: number[];
  status: "sending" | "failed";
  error?: string;
  /** Set for a voice note: its length in seconds */
  voiceSeconds?: number;
  /** Real size (and length of videos) of each file, read before the bubble is drawn so it never changes shape while uploading */
  meta?: ({ width: number; height: number; duration?: number } | null)[];
}

/**
 * A message that is still on its way, drawn like WhatsApp does: the photos or videos you picked with a progress ring over them.
 * If it does not go through it says so and offers Retry (it only re-sends what has not been uploaded) or Delete.
 */
export default function OutboxBubble({ item, onRetry, onRemove }: { item: OutboxItem; onRetry: () => void; onRemove: () => void }) {
  const tiles = useMemo(() => item.files.map((f) => ({ url: URL.createObjectURL(f), kind: kindFromFile(f, f.name), name: f.name })), [item.files]);
  useEffect(() => () => tiles.forEach((t) => URL.revokeObjectURL(t.url)), [tiles]);
  const total = item.progress.length ? item.progress.reduce((a, b) => a + b, 0) / item.progress.length : 0;
  const failed = item.status === "failed";
  const R = 20, C = 2 * Math.PI * R;
  const shown = tiles.slice(0, 4);
  const extra = tiles.length - shown.length;
  const single = shown.length === 1;
  const { ratios, durations } = useMeasure(tiles, item.meta);
  
  if (item.voiceSeconds !== undefined) {
    const m = Math.floor(item.voiceSeconds / 60), sec = String(Math.round(item.voiceSeconds % 60)).padStart(2, "0");
    return (
      <div className="flex flex-col items-end" data-outbox={item.id}>
        <div className="flex items-center gap-3 rounded-[22px] bg-[var(--bubble-me)] text-white pl-3 pr-5 py-2.5 min-w-[200px]">
          {failed ? (
            <button onClick={onRetry} aria-label="Retry sending" className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 9M18.4 9A8 8 0 005.6 15" /></svg></button>
          ) : (
            <button onClick={onRemove} aria-label="Cancel upload" className="relative w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press">
              <svg className="absolute inset-0 w-9 h-9 -rotate-90" viewBox="0 0 48 48"><circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="4" /><circle cx="24" cy="24" r={R} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.04, total))} style={{ transition: "stroke-dashoffset .25s" }} /></svg>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
          <span className="text-[17px] font-semibold">Voice note {m}:{sec}</span>
        </div>
        {failed ? (
          <div className="mt-1 flex items-center gap-3 text-[12px]"><span className="text-red-500 font-semibold">{item.error || "Not sent"}</span><button onClick={onRemove} className="text-gray-500 font-semibold press">Delete</button></div>
        ) : <span className="mt-0.5 text-[11px] text-gray-400">Sending {Math.round(total * 100)}%</span>}
      </div>
    );
  }

  // Each kind of file gets its own bubble. Photos and videos take the shape of the picture, so a tall photo gets a tall bubble.
  const first = item.files[0];
  const onlyFile = item.files.length === 1;
  const kind0 = tiles[0]?.kind;
  if (onlyFile && kind0 === "file") return <FileUpload item={item} total={total} failed={failed} onRetry={onRetry} onRemove={onRemove} />;
  if (onlyFile && kind0 === "audio") return <FileUpload item={item} total={total} failed={failed} onRetry={onRetry} onRemove={onRemove} audio />;

  // Same frame as the sent message (MessageBubble's MediaGrid): same border, gaps, widths and background, so nothing shifts when it is sent
  const hasCaption = !!item.caption;
  return (
    <div className="flex flex-col items-end" data-outbox={item.id}>
      <div className={hasCaption ? "flex w-fit max-w-[84%] flex-col rounded-[22px] bg-[var(--bubble-me)] p-2.5 text-white md:max-w-[62%]" : ""}>
        {hasCaption && <div className="px-0.5 pt-0.5 pb-2 text-[17px] leading-snug break-words [overflow-wrap:anywhere]">{item.caption}</div>}
        <div className={`relative grid ${single ? "grid-cols-1 max-w-full" : "grid-cols-2 w-[250px] md:w-[290px] max-w-full"} gap-0.5 overflow-hidden ${hasCaption ? "rounded-[16px]" : "rounded-[22px] border border-black/10 dark:border-white/10"}`} style={single ? { width: `min(${bubbleWidth(ratios[tiles[0].url])}px, 78vw)` } : undefined}>
        {shown.map((t, i) => (
          <div key={t.url} className={`relative overflow-hidden bg-gray-200 dark:bg-gray-800 ${single ? "" : "aspect-square"} ${tiles.length === 3 && i === 0 ? "col-span-2 !aspect-[2/1]" : ""}`} style={single ? { aspectRatio: clampRatio(ratios[t.url]) } : undefined}>
            {t.kind === "image" ? <img src={t.url} alt="" className="absolute inset-0 w-full h-full object-cover" />
              : t.kind === "video" ? (
                <>
                  <video src={`${t.url}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover" />
                  <span className="absolute left-2 bottom-2 flex items-center gap-1 rounded-full bg-black/60 text-white text-[11px] font-semibold px-2 py-0.5">
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    {durations[t.url] ? fmtDuration(durations[t.url]) : "Video"}
                  </span>
                </>
              ) : <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs font-semibold break-all">{t.name}</div>}
            {i === shown.length - 1 && extra > 0 && <span className="absolute inset-0 bg-black/55 text-white text-xl font-bold flex items-center justify-center">+{extra}</span>}
          </div>
        ))}
        {/* Progress ring, or the retry button when it did not go through */}
        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
          {failed ? (
            <button onClick={onRetry} aria-label="Retry sending" className="flex flex-col items-center gap-1 text-white press">
              <span className="w-12 h-12 rounded-full bg-black/60 flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 15M18.4 9A8 8 0 005.6 9" /></svg>
              </span>
              <span className="text-xs font-bold">Retry</span>
            </button>
          ) : (
            <button onClick={onRemove} aria-label="Cancel upload" className="relative w-12 h-12 rounded-full bg-black/55 text-white flex items-center justify-center press">
              <svg className="absolute inset-0 w-12 h-12 -rotate-90" viewBox="0 0 48 48"><circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" /><circle cx="24" cy="24" r={R} fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.03, total))} /></svg>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>
        </div>
      </div>
      <Status item={item} total={total} failed={failed} onRemove={onRemove} size={first ? formatBytes(first.size) : ""} />
    </div>
  );
}

const fmtDuration = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

function Status({ item, total, failed, onRemove, size }: { item: OutboxItem; total: number; failed: boolean; onRemove: () => void; size?: string }) {
  return failed ? (
    <div className="mt-1 flex items-center gap-3 text-[12px]">
      <span className="text-red-500 font-semibold">{item.error || "Not sent"}</span>
      <button onClick={onRemove} className="text-gray-500 font-semibold press">Delete</button>
    </div>
  ) : (
    <span className="mt-0.5 text-[11px] text-gray-400">Sending {Math.round(total * 100)}%{size ? ` of ${size}` : ""}</span>
  );
}

const EXT_COLOR: Record<string, string> = { pdf: "bg-red-500", doc: "bg-blue-500", docx: "bg-blue-500", xls: "bg-green-600", xlsx: "bg-green-600", csv: "bg-green-600", ppt: "bg-orange-500", pptx: "bg-orange-500", zip: "bg-amber-500", rar: "bg-amber-500", txt: "bg-gray-500" };

/** A document or an audio file: a card with the file type, its name and size, and a bar that fills as it goes up. */
function FileUpload({ item, total, failed, onRetry, onRemove, audio = false }: { item: OutboxItem; total: number; failed: boolean; onRetry: () => void; onRemove: () => void; audio?: boolean }) {
  const f = item.files[0];
  const ext = (f.name.split(".").pop() || "file").toLowerCase().slice(0, 4);
  return (
    <div className="flex flex-col items-end" data-outbox={item.id}>
      <div className="w-[260px] max-w-[78vw] rounded-[22px] bg-[var(--bubble-me)] text-white p-3">
        <div className="flex items-center gap-3">
          <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-[11px] font-black uppercase shrink-0 ${audio ? "bg-purple-500" : EXT_COLOR[ext] || "bg-gray-500"}`}>
            {audio ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19a3 3 0 11-6 0 3 3 0 016 0zm12-3a3 3 0 11-6 0 3 3 0 016 0z" /></svg> : ext}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold truncate">{f.name}</p>
            <p className="text-[12px] text-white/70">{formatBytes(f.size)}</p>
          </div>
          {failed ? (
            <button onClick={onRetry} aria-label="Retry sending" className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 15M18.4 9A8 8 0 005.6 9" /></svg></button>
          ) : (
            <button onClick={onRemove} aria-label="Cancel upload" className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg></button>
          )}
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-white/25 overflow-hidden"><div className="h-full rounded-full bg-white transition-[width] duration-200" style={{ width: `${Math.max(3, Math.round(total * 100))}%` }} /></div>
      </div>
      {item.caption && <div className="mt-1 max-w-[260px] px-4 py-2.5 rounded-[22px] text-[17px] break-words bg-[var(--bubble-me)] text-white">{item.caption}</div>}
      <Status item={item} total={total} failed={failed} onRemove={onRemove} />
    </div>
  );
}

/** Reads the real width, height and length of each picture or video, so the bubble can take its shape before it is sent */
function useMeasure(tiles: { url: string; kind: string }[], meta?: ({ width: number; height: number; duration?: number } | null)[]) {
  const [ratios, setRatios] = useState<Record<string, number>>(() => {
    const r: Record<string, number> = {};
    tiles.forEach((t, i) => { const m = meta?.[i]; if (m?.width && m?.height) r[t.url] = m.width / m.height; });
    return r;
  });
  const [durations, setDurations] = useState<Record<string, number>>(() => {
    const d: Record<string, number> = {};
    tiles.forEach((t, i) => { const m = meta?.[i]; if (m?.duration) d[t.url] = m.duration; });
    return d;
  });
  useEffect(() => {
    let live = true;
    tiles.forEach((t, i) => {
      if (meta?.[i]?.width) return; // already measured before the bubble was drawn
      if (t.kind === "image") {
        const im = new Image();
        im.onload = () => live && im.naturalHeight && setRatios((p) => ({ ...p, [t.url]: im.naturalWidth / im.naturalHeight }));
        im.src = t.url;
      } else if (t.kind === "video") {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => {
          if (!live) return;
          if (v.videoHeight) setRatios((p) => ({ ...p, [t.url]: v.videoWidth / v.videoHeight }));
          if (Number.isFinite(v.duration)) setDurations((p) => ({ ...p, [t.url]: v.duration }));
        };
        v.src = t.url;
      }
    });
    return () => { live = false; };
  }, [tiles]);
  return { ratios, durations };
}

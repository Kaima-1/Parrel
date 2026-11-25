"use client";

import { useEffect, useMemo } from "react";
import { kindFromFile } from "@/features/chat/media/types";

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
  
  if (item.voiceSeconds !== undefined) {
    const m = Math.floor(item.voiceSeconds / 60), sec = String(Math.round(item.voiceSeconds % 60)).padStart(2, "0");
    return (
      <div className="flex flex-col items-end" data-outbox={item.id}>
        <div className="flex items-center gap-3 rounded-[22px] bg-blue-600 text-white pl-3 pr-5 py-2.5 min-w-[200px]">
          {failed ? (
            <button onClick={onRetry} aria-label="Retry sending" className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 9M18.4 9A8 8 0 005.6 15" /></svg></button>
          ) : (
            <button onClick={onRemove} aria-label="Cancel upload" className="relative w-9 h-9 rounded-full bg-white/20 flex items-center justify-center press">
              <svg className="absolute inset-0 w-9 h-9 -rotate-90" viewBox="0 0 48 48"><circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="4" /><circle cx="24" cy="24" r={R} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.04, total))} style={{ transition: "stroke-dashoffset .25s" }} /></svg>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
          <span className="text-[15px] font-semibold">Voice note {m}:{sec}</span>
        </div>
        {failed ? (
          <div className="mt-1 flex items-center gap-3 text-[12px]"><span className="text-red-500 font-semibold">{item.error || "Not sent"}</span><button onClick={onRemove} className="text-gray-500 font-semibold press">Delete</button></div>
        ) : <span className="mt-0.5 text-[11px] text-gray-400">Sending {Math.round(total * 100)}%</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end" data-outbox={item.id}>
      <div className={`relative overflow-hidden rounded-[22px] bg-black/10 dark:bg-white/10 ${single ? "w-[230px]" : "w-[250px] grid grid-cols-2 gap-0.5"}`}>
        {shown.map((t, i) => (
          <div key={t.url} className={`relative bg-black/20 ${single ? "aspect-[4/5]" : "aspect-square"}`}>
            {t.kind === "image" ? <img src={t.url} alt="" className="absolute inset-0 w-full h-full object-cover" />
              : t.kind === "video" ? <video src={`${t.url}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover" />
              : <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs font-semibold break-all">{t.name}</div>}
            {i === shown.length - 1 && extra > 0 && <span className="absolute inset-0 bg-black/55 text-white text-xl font-bold flex items-center justify-center">+{extra}</span>}
          </div>
        ))}
        {/* Progress ring, or the retry button when it did not go through */}
        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
          {failed ? (
            <button onClick={onRetry} aria-label="Retry sending" className="flex flex-col items-center gap-1 text-white press">
              <span className="w-12 h-12 rounded-full bg-black/60 flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 9M18.4 9A8 8 0 005.6 15" /></svg>
              </span>
              <span className="text-xs font-bold">Retry</span>
            </button>
          ) : (
            <button onClick={onRemove} aria-label="Cancel upload" className="relative w-12 h-12 rounded-full bg-black/55 text-white flex items-center justify-center press">
              <svg className="absolute inset-0 w-12 h-12 -rotate-90" viewBox="0 0 48 48"><circle cx="24" cy="24" r={R} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" /><circle cx="24" cy="24" r={R} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.04, total))} style={{ transition: "stroke-dashoffset .25s" }} /></svg>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>
      </div>
      {item.caption && <div className="mt-1 max-w-[250px] px-4 py-2.5 rounded-[22px] text-[15px] break-words bg-blue-600 text-white">{item.caption}</div>}
      {failed ? (
        <div className="mt-1 flex items-center gap-3 text-[12px]">
          <span className="text-red-500 font-semibold">{item.error || "Not sent"}</span>
          <button onClick={onRemove} className="text-gray-500 font-semibold press">Delete</button>
        </div>
      ) : (
        <span className="mt-0.5 text-[11px] text-gray-400">Sending {Math.round(total * 100)}%</span>
      )}
    </div>
  );
}

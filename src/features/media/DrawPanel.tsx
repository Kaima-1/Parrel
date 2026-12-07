"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { haptics } from "@/lib/haptics";
import { EDIT_ICON } from "@/features/media/editorIcons";
import ColorSlider from "@/features/media/ColorSlider";
import type { StrokeKind } from "@/features/media/markup";
import { recordEmoji, useEmojiSuggestions } from "@/lib/emojiStore";

// The emoji library only downloads when it is first opened
const EmojiLibrary = dynamic(() => import("@/components/ui/EmojiLibrary"), { ssr: false });

interface Props {
  kind: StrokeKind;
  setKind: (k: StrokeKind) => void;
  emoji: string;
  setEmoji: (e: string) => void;
  color: string;
  setColor: (c: string) => void;
  pen: number;
  setPen: (n: number) => void;
}

const BLUR_ICON = "M4 4h5v5H4zM15 4h5v5h-5zM9.5 9.5h5v5h-5zM4 15h5v5H4zM15 15h5v5h-5z";

/**
 * Draw options, shared by the photo and the video editor:
 * glow line, blur (pixelate) line, emoji line, then one colour slider (or the emoji to draw with), then the brush size.
 */
export default function DrawPanel({ kind, setKind, emoji, setEmoji, color, setColor, pen, setPen }: Props) {
  const [library, setLibrary] = useState(false);
  const { suggested } = useEmojiSuggestions(8);
  const mode = (k: StrokeKind) => { haptics.select(); setKind(kind === k ? "pen" : k); };
  const btn = (on: boolean) => `shrink-0 w-10 h-10 rounded-full flex items-center justify-center press border transition-all ${on ? "bg-white text-black border-white shadow-[0_0_14px_rgba(255,255,255,.65)]" : "bg-white/10 backdrop-blur-xl border-white/20 text-white"}`;
  const pick = (e: string) => { recordEmoji(e); setEmoji(e); setKind("emoji"); };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5">
        <button onClick={() => mode("glow")} aria-label="Glowing line" aria-pressed={kind === "glow"} className={btn(kind === "glow")}>
          <svg className="w-[19px] h-[19px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={EDIT_ICON.glow} /></svg>
        </button>
        <button onClick={() => mode("blur")} aria-label="Blur line" aria-pressed={kind === "blur"} className={btn(kind === "blur")}>
          <svg className="w-[19px] h-[19px]" fill="currentColor" viewBox="0 0 24 24"><path d={BLUR_ICON} /></svg>
        </button>
        <button onClick={() => { haptics.select(); if (kind === "emoji") setLibrary(true); else { setKind("emoji"); if (!emoji) setLibrary(true); } }} aria-label="Emoji line" aria-pressed={kind === "emoji"} className={btn(kind === "emoji")}>
          <span className="text-[20px] leading-none">{emoji || "🙂"}</span>
        </button>
        <span className="w-px h-6 bg-white/20 shrink-0" />
        {kind === "emoji" ? (
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {suggested.map((e) => (
              <button key={e} onClick={() => { haptics.select(); pick(e); }} aria-label={`Draw with ${e}`} className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-[20px] press ${emoji === e ? "bg-white/25 border border-white/60" : "bg-white/5"}`}>{e}</button>
            ))}
            <button onClick={() => { haptics.tap(); setLibrary(true); }} aria-label="More emoji" className="shrink-0 w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center press"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M12 5v14m7-7H5" /></svg></button>
          </div>
        ) : kind === "blur" ? (
          <p className="flex-1 text-[12px] text-white/60 leading-snug">Draw over what you want to hide.</p>
        ) : (
          <ColorSlider value={color} onChange={setColor} className="flex-1 min-w-0" />
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="w-2 h-2 rounded-full bg-white/80 shrink-0" />
        <input type="range" min={0.004} max={0.04} step={0.002} value={pen} onChange={(e) => setPen(Number(e.target.value))} aria-label="Brush size" className="flex-1 accent-white h-6" />
        <span className="w-5 h-5 rounded-full bg-white/80 shrink-0" />
      </div>
      {library && <EmojiLibrary z={700} onPick={(e) => pick(e)} onClose={() => setLibrary(false)} />}
    </div>
  );
}

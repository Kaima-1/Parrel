"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { MARKUP_COLORS, readableOn, TEXT_FONT, type TextItem, type TextStyle } from "@/features/media/markup";

interface Props {
  /** The text being edited, or null for a new one */
  initial: TextItem | null;
  onDone: (item: Omit<TextItem, "id" | "x" | "y" | "rot" | "scale">) => void;
  onCancel: () => void;
}

const STYLES: TextStyle[] = ["plain", "box", "outline"];
const PREVIEW_W = 340;

/**
 * The text page: the picture fades back, the keyboard is open and you type right where the words will sit.
 * Colour, style and size sit above the keyboard. Same idea as the text screen in Snapchat.
 */
export default function TextComposer({ initial, onDone, onCancel }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial?.text ?? "");
  const [color, setColor] = useState(initial?.color ?? "#ffffff");
  const [style, setStyle] = useState<TextStyle>(initial?.style ?? "plain");
  const [size, setSize] = useState(initial ? initial.size * initial.scale : 0.085);

  // The keyboard was already opened by the Text button (iPhone only allows it straight from a tap); this takes the focus over
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const t = setTimeout(() => el.focus(), 120);
    return () => clearTimeout(t);
  }, []);
  // Grow with the words
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, window.innerHeight * 0.45)}px`;
  }, [text, size, style]);

  const fs = size * PREVIEW_W;
  const finish = () => {
    haptics.success();
    if (!text.trim()) return onCancel();
    onDone({ text: text.replace(/\s+$/g, ""), color, style, size: size });
  };
  const cycle = () => { haptics.select(); setStyle((s) => STYLES[(STYLES.indexOf(s) + 1) % STYLES.length]); };

  const textStyle: React.CSSProperties = {
    fontFamily: TEXT_FONT, fontWeight: 800, fontSize: fs, lineHeight: 1.22, textAlign: "center",
    color: style === "box" ? readableOn(color) : color,
    background: style === "box" ? color : "transparent",
    borderRadius: style === "box" ? fs * 0.34 : 0,
    padding: style === "box" ? `${fs * 0.3}px ${fs * 0.42}px` : "0",
    textShadow: style === "outline" ? `-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 0 #000` : style === "plain" ? "0 1px 8px rgba(0,0,0,.5)" : "none",
  };

  return createPortal(
    <div className="vv-overlay z-[640] flex flex-col text-white anim-fade" role="dialog" aria-modal="true" aria-label="Add text" style={{ background: "rgba(0,0,23,.78)", WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)" }}>
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between">
        <button onClick={() => { haptics.tap(); onCancel(); }} aria-label="Cancel" className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        <button onClick={cycle} aria-label="Text style" className="h-10 min-w-10 px-3.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center gap-1.5 press text-[14px] font-extrabold">
          <span className={style === "box" ? "px-1.5 rounded bg-white text-black" : style === "outline" ? "[-webkit-text-stroke:1px_#fff] text-transparent" : ""}>Aa</span>
        </button>
        <button onClick={finish} className="h-10 px-5 rounded-full bg-white/20 backdrop-blur-xl border border-white/20 text-[15px] font-bold press">Done</button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-6" onClick={() => area.current?.focus()}>
        <textarea
          ref={area}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={1}
          maxLength={200}
          placeholder="Type something"
          aria-label="Text"
          enterKeyHint="enter"
          autoCapitalize="sentences"
          className="w-full max-w-[360px] resize-none bg-transparent outline-none placeholder:text-white/40 caret-white overflow-hidden"
          style={textStyle}
        />
      </div>

      <div className="shrink-0 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <div className="px-6 flex items-center gap-3 mb-3">
          <span className="text-[13px] font-bold text-white/70">A</span>
          <input type="range" min={4} max={16} step={0.5} value={size * 100} onChange={(e) => setSize(Number(e.target.value) / 100)} aria-label="Text size" onPointerUp={() => area.current?.focus()} className="flex-1 accent-white h-6" />
          <span className="text-[22px] font-bold text-white/70 leading-none">A</span>
        </div>
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-5 pb-1" onPointerDown={(e) => e.preventDefault()}>
          {MARKUP_COLORS.map((c) => (
            <button key={c} onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setColor(c); }} aria-label={`Colour ${c}`} aria-pressed={color === c}
              className={`shrink-0 w-8 h-8 rounded-full border-2 press ${color === c ? "border-white scale-110" : "border-white/35"}`} style={{ background: c }} />
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

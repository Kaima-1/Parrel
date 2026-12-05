"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { FONTS, fontOf, MARKUP_COLORS, readableOn, type TextFont, type TextItem, type TextStyle } from "@/features/media/markup";

interface Props {
  /** The text being edited, or null for a new one */
  initial: TextItem | null;
  onDone: (item: Omit<TextItem, "id" | "x" | "y" | "rot" | "scale">) => void;
  onCancel: () => void;
}

const STYLES: TextStyle[] = ["plain", "box", "outline"];
const PREVIEW_W = 340;
const SIZE_MIN = 0.04, SIZE_MAX = 0.16;

/**
 * The text page: the picture fades back, the keyboard is open and you type right where the words will sit.
 * It follows the visible area, so the top bar stays put and the size bar, fonts and colours sit right above the keyboard.
 */
export default function TextComposer({ initial, onDone, onCancel }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(initial?.text ?? "");
  const [color, setColor] = useState(initial?.color ?? "#ffffff");
  const [style, setStyle] = useState<TextStyle>(initial?.style ?? "plain");
  const [font, setFont] = useState<TextFont>(initial?.font ?? "classic");
  const [size, setSize] = useState(initial ? initial.size * initial.scale : 0.085);
  const [fonts, setFonts] = useState(true);
  const [vv, setVv] = useState<{ top: number; h: number } | null>(null);

  // Follow the visible area: when the keyboard opens the page can scroll on iPhone, which used to push the top bar away
  useEffect(() => {
    const v = window.visualViewport;
    const sync = () => {
      window.scrollTo(0, 0);
      setVv(v ? { top: v.offsetTop, h: v.height } : null);
    };
    sync();
    v?.addEventListener("resize", sync);
    v?.addEventListener("scroll", sync);
    window.addEventListener("scroll", sync);
    const html = document.documentElement, prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { v?.removeEventListener("resize", sync); v?.removeEventListener("scroll", sync); window.removeEventListener("scroll", sync); html.style.overflow = prev; };
  }, []);

  // The keyboard was already opened by the Text button (iPhone only allows it straight from a tap); this takes the focus over
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const t = setTimeout(() => el.focus(), 120);
    return () => clearTimeout(t);
  }, []);
  const keepKeyboard = () => { const el = area.current; if (el && document.activeElement !== el) el.focus(); };

  const f = fontOf(font);
  const fs = size * PREVIEW_W;
  const pad = style === "box" ? fs * 0.34 : 0;
  const finish = () => {
    haptics.success();
    if (!text.trim()) return onCancel();
    onDone({ text: text.replace(/\s+$/g, ""), color, style, font, size });
  };
  const cycleStyle = () => { haptics.select(); setStyle((s) => STYLES[(STYLES.indexOf(s) + 1) % STYLES.length]); };

  const base: React.CSSProperties = {
    fontFamily: f.family, fontWeight: f.weight, fontSize: fs, lineHeight: 1.22, textAlign: "center", letterSpacing: f.track ? `${f.track}em` : undefined,
    whiteSpace: "pre-wrap", overflowWrap: "anywhere", wordBreak: "break-word", margin: 0, border: 0,
  };
  const shown = f.upper ? text.toUpperCase() : text;
  const fg = style === "box" ? readableOn(color) : color;
  const glyphShadow = style === "outline"
    ? "-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 0 #000"
    : style === "plain" ? "0 1px 8px rgba(0,0,0,.5)" : "none";

  // Size bar: drag anywhere on it. It never takes focus, so the keyboard stays open
  const setFromY = (clientY: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const t = 1 - Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    setSize(Math.round((SIZE_MIN + t * (SIZE_MAX - SIZE_MIN)) * 1000) / 1000);
  };
  const frac = (size - SIZE_MIN) / (SIZE_MAX - SIZE_MIN);

  const glass = "bg-white/10 backdrop-blur-xl border border-white/20";
  const style_ = vv ? { top: vv.top, height: vv.h, background: "rgba(0,0,23,.78)", WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)" } as React.CSSProperties : { background: "rgba(0,0,23,.78)", WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)" } as React.CSSProperties;

  return createPortal(
    <div className={`fixed left-0 right-0 ${vv ? "" : "top-0 bottom-0"} z-[640] flex flex-col text-white anim-fade select-none`} role="dialog" aria-modal="true" aria-label="Add text" style={style_}>
      {/* Top bar stays at the top of what you can see */}
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
        <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); onCancel(); }} aria-label="Cancel" className={`w-10 h-10 rounded-full ${glass} flex items-center justify-center press`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        <div className="flex items-center gap-2">
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setFonts((v) => !v); }} aria-label="Text styles" aria-pressed={fonts} className={`h-10 min-w-10 px-3.5 rounded-full flex items-center justify-center press text-[15px] ${fonts ? "bg-white text-black" : glass}`} style={{ fontFamily: f.family, fontWeight: f.weight }}>Aa</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={cycleStyle} aria-label="Text background" className={`h-10 w-10 rounded-full ${glass} flex items-center justify-center press`}>
            <span className={`w-6 h-6 rounded-md flex items-center justify-center text-[14px] font-extrabold leading-none ${style === "box" ? "bg-white text-black" : style === "outline" ? "border-2 border-white" : "border border-dashed border-white/60"}`}>A</span>
          </button>
        </div>
        <button onPointerDown={(e) => e.preventDefault()} onClick={finish} className="h-10 px-5 rounded-full bg-white/20 backdrop-blur-xl border border-white/20 text-[15px] font-bold press">Done</button>
      </div>

      {/* The words, with a background that hugs every line */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center pl-16 pr-6" onClick={keepKeyboard}>
        <div className="relative w-full max-w-[360px] max-h-full overflow-y-auto no-scrollbar">
          <div aria-hidden style={{ ...base, color: fg, textShadow: glyphShadow, WebkitTextStroke: undefined }}>
            {style === "box"
              ? <span style={{ background: color, color: fg, padding: `${fs * 0.04}px ${pad}px`, borderRadius: fs * 0.3, WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{shown}</span>
              : shown}
            {"\u200b"}
            {!shown && <span style={{ color: "rgba(255,255,255,.4)" }}>Type something</span>}
          </div>
          <textarea
            ref={area}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            aria-label="Text"
            enterKeyHint="enter"
            autoCapitalize="sentences"
            className="absolute inset-0 w-full h-full resize-none bg-transparent outline-none overflow-hidden"
            style={{ ...base, paddingLeft: pad, paddingRight: pad, color: "transparent", WebkitTextFillColor: "transparent", caretColor: fg === "#000000" && style === "box" ? "#000" : "#fff" }}
          />
        </div>
      </div>

      {/* Size bar on the left edge: always one drag away, never closes the keyboard */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2" style={{ marginTop: -20 }} onPointerDown={(e) => e.preventDefault()}>
        <span className="text-[17px] font-bold text-white/80 leading-none">A</span>
        <div
          ref={track}
          role="slider"
          aria-label="Text size"
          aria-orientation="vertical"
          aria-valuemin={4}
          aria-valuemax={16}
          aria-valuenow={Math.round(size * 100)}
          className="relative w-9 h-[190px] touch-none flex justify-center cursor-pointer"
          onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setFromY(e.clientY); haptics.tap(); }}
          onPointerMove={(e) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) setFromY(e.clientY); }}
          onPointerUp={() => { haptics.select(); keepKeyboard(); }}
        >
          <span className="absolute inset-y-0 w-[6px] rounded-full bg-white/20 backdrop-blur-xl" />
          <span className="absolute bottom-0 w-[6px] rounded-full bg-white" style={{ height: `${frac * 100}%` }} />
          <span className="absolute w-7 h-7 rounded-full bg-white shadow-lg border border-black/10" style={{ bottom: `calc(${frac * 100}% - 14px)` }} />
        </div>
        <span className="text-[11px] font-bold text-white/80 leading-none">A</span>
      </div>

      {/* Above the keyboard: fonts, then colours */}
      <div className="shrink-0 pb-[max(0.6rem,env(safe-area-inset-bottom))]" onPointerDown={(e) => e.preventDefault()}>
        {fonts && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-2.5">
            {FONTS.map((x) => (
              <button key={x.key} onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setFont(x.key); }} aria-pressed={font === x.key}
                className={`shrink-0 h-9 px-4 rounded-full text-[15px] whitespace-nowrap press border ${font === x.key ? "bg-white text-black border-white" : "bg-white/10 backdrop-blur-xl border-white/20"}`}
                style={{ fontFamily: x.family, fontWeight: x.weight, textTransform: x.upper ? "uppercase" : undefined }}>{x.label}</button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-5 pb-1">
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

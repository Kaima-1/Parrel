"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import FilterThumb from "@/components/media/FilterThumb";
import { applyAdjust, FILTERS, SLIDERS, ZERO, type Adjust } from "@/lib/photoLook";
import ViewModePicker from "@/features/chat/media/ViewModePicker";
import VideoPlayer from "@/features/chat/media/VideoPlayer";
import { ViewMode } from "@/features/chat/media/types";
import { haptic } from "@/lib/haptics";
import dynamic from "next/dynamic";
// The emoji library and its list of emoji only download when it is first opened
const EmojiLibrary = dynamic(() => import("@/components/ui/EmojiLibrary"), { ssr: false });
import { EMOJI_FONT, recordEmoji, useEmojiSuggestions } from "@/lib/emojiStore";

interface Props {
  kind: "image" | "video";
  blob: Blob;
  onSend: (result: { blob: Blob; mode: ViewMode; seconds: number }) => void;
  onRetake?: () => void;
  onCancel: () => void;
  /** Editing a photo that is about to be sent from the chat: no view options, button says Done */
  hideViewMode?: boolean;
  doneLabel?: string;
}

type Tool = "none" | "crop" | "draw" | "emoji" | "filters" | "adjust";
interface Stroke { color: string; size: number; points: { x: number; y: number }[] }
interface Sticker { id: number; emoji: string; x: number; y: number; size: number }
interface Rect { x: number; y: number; w: number; h: number }
// Every change is remembered in order, so Undo steps back through drawing, emoji and cropping alike
type Step =
  | { type: "stroke" }
  | { type: "sticker"; id: number }
  | { type: "crop"; base: HTMLCanvasElement; size: { w: number; h: number }; strokes: Stroke[]; stickers: Sticker[] };

const COLORS = ["#ffffff", "#0A084B", "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"];
const ASPECTS: { label: string; ratio: number | null }[] = [{ label: "Free", ratio: null }, { label: "1:1", ratio: 1 }, { label: "4:5", ratio: 0.8 }, { label: "16:9", ratio: 16 / 9 }];
const MAX_SIDE = 1600;

const ToolButton = ({ active, label, onClick, children, disabled }: { active?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) => (
  <button onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors disabled:opacity-30 ${active ? "bg-white text-black" : "text-white hover:bg-white/15 active:bg-white/25"}`}>{children}</button>
);

// Edit a photo (crop, draw, emoji) or preview a video, choose how it is viewed, then send, save or discard
export default function MediaEditor({ kind, blob, onSend, onRetake, onCancel, hideViewMode = false, doneLabel = "Send" }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState<Tool>("none");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [color, setColor] = useState(COLORS[2]);
  const [brush, setBrush] = useState(8);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const [mode, setMode] = useState<ViewMode>("keep");
  const [seconds, setSeconds] = useState(5);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [library, setLibrary] = useState(false);
  const [look, setLook] = useState<{ name: string; adjust: Adjust }>({ name: "Original", adjust: ZERO });
  const [adjTool, setAdjTool] = useState<keyof Adjust>("brightness");
  const [thumbSrc, setThumbSrc] = useState<ImageBitmap | null>(null);
  const litRef = useRef<{ src: HTMLCanvasElement | null; key: string; canvas: HTMLCanvasElement | null }>({ src: null, key: "", canvas: null });
  const { suggested } = useEmojiSuggestions(6);
  const [notice, setNotice] = useState("");
  const [log, setLog] = useState<Step[]>([]);
  const drawing = useRef<Stroke | null>(null);
  const drag = useRef<any>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  // Load the photo into a base canvas, scaled down when it is very large
  useEffect(() => {
    if (kind !== "image" || !url) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      baseRef.current = c;
      setSize({ w: c.width, h: c.height });
      setReady(true);
    };
    img.src = url;
  }, [kind, url]);

  // Fit the canvas inside the stage, and keep fitting whenever the stage changes size
  const measure = useCallback(() => {
    const el = wrapRef.current;
    if (!el || !size.w) return;
    const cs = getComputedStyle(el);
    const availW = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const s = Math.min(availW / size.w, availH / size.h);
    if (s > 0) setBox({ w: Math.round(size.w * s), h: Math.round(size.h * s) });
  }, [size]);
  useEffect(() => {
    measure();
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const paint = useCallback((ctx: CanvasRenderingContext2D) => {
    const base = baseRef.current;
    if (!base) return;
    ctx.clearRect(0, 0, base.width, base.height);
    // The filter is applied once to a copy of the photo and reused, so drawing stays smooth
    let src: HTMLCanvasElement = base;
    const key = JSON.stringify(look.adjust);
    if (key !== JSON.stringify(ZERO)) {
      const c = litRef.current;
      if (c.src !== base || c.key !== key || !c.canvas) {
        const lit = document.createElement("canvas");
        lit.width = base.width; lit.height = base.height;
        const lctx = lit.getContext("2d")!;
        lctx.drawImage(base, 0, 0);
        applyAdjust(lctx, lit.width, lit.height, look.adjust);
        litRef.current = { src: base, key, canvas: lit };
      }
      src = litRef.current.canvas!;
    }
    ctx.drawImage(src, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of strokes) {
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size * (base.width / 800);
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      s.points.forEach((p) => ctx.lineTo(p.x, p.y));
      if (s.points.length === 1) ctx.lineTo(s.points[0].x + 0.1, s.points[0].y);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const st of stickers) {
      ctx.font = `${st.size}px ${EMOJI_FONT}`;
      ctx.fillText(st.emoji, st.x, st.y);
      if (st.id === selected && tool === "emoji") {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(st.x - st.size * 0.65, st.y - st.size * 0.65, st.size * 1.3, st.size * 1.3);
        ctx.setLineDash([]);
      }
    }
  }, [strokes, stickers, selected, tool, look]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !ready) return;
    c.width = size.w; c.height = size.h;
    paint(c.getContext("2d")!);
  }, [paint, ready, size]);

  const toBase = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
  };

  // ----- Drawing and stickers -----
  const onDown = (e: React.PointerEvent) => {
    if (tool === "draw") {
      (e.target as Element).setPointerCapture(e.pointerId);
      drawing.current = { color, size: brush, points: [toBase(e)] };
      setStrokes((s) => [...s, drawing.current!]);
      setLog((l) => [...l, { type: "stroke" }]);
    } else if (tool === "emoji") {
      const p = toBase(e);
      const hit = [...stickers].reverse().find((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.size * 0.7);
      if (hit) {
        (e.target as Element).setPointerCapture(e.pointerId);
        setSelected(hit.id);
        drag.current = { type: "sticker", id: hit.id, dx: hit.x - p.x, dy: hit.y - p.y };
      } else setSelected(null);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (tool === "draw" && drawing.current) {
      drawing.current.points.push(toBase(e));
      setStrokes((s) => [...s]);
    } else if (tool === "emoji" && drag.current?.type === "sticker") {
      const p = toBase(e);
      setStickers((all) => all.map((s) => (s.id === drag.current.id ? { ...s, x: Math.max(s.size * 0.4, Math.min(size.w - s.size * 0.4, p.x + drag.current.dx)), y: Math.max(s.size * 0.4, Math.min(size.h - s.size * 0.4, p.y + drag.current.dy)) } : s)));
    }
  };
  const onUp = () => { drawing.current = null; drag.current = null; };

  const addSticker = (emoji: string) => {
    haptic(8);
    recordEmoji(emoji);
    const id = Date.now();
    setStickers((s) => [...s, { id, emoji, x: size.w / 2, y: size.h / 2, size: Math.round(size.w * 0.16) }]);
    setLog((l) => [...l, { type: "sticker", id }]);
    setSelected(id);
  };
  const resizeSticker = (d: number) => setStickers((all) => all.map((s) => (s.id === selected ? { ...s, size: Math.max(30, s.size * d) } : s)));
  const removeSticker = () => { setStickers((all) => all.filter((s) => s.id !== selected)); setSelected(null); };
  const undo = () => {
    haptic(6);
    // Steps that no longer have anything to undo (a sticker that was already removed) are skipped
    const stack = [...log];
    while (stack.length) {
      const step = stack.pop()!;
      if (step.type === "stroke" && strokes.length) { setStrokes((s) => s.slice(0, -1)); break; }
      if (step.type === "sticker" && stickers.some((s) => s.id === step.id)) { setStickers((all) => all.filter((s) => s.id !== step.id)); setSelected(null); break; }
      if (step.type === "crop") {
        baseRef.current = step.base;
        setSize(step.size);
        setStrokes(step.strokes);
        setStickers(step.stickers);
        setCrop(null);
        setTool("none");
        break;
      }
    }
    setLog(stack);
  };
  const canUndo = log.some((st) => st.type === "crop" || (st.type === "stroke" && strokes.length > 0) || (st.type === "sticker" && stickers.some((s) => s.id === st.id)));

  // ----- Crop -----
  const startCrop = () => {
    setTool("crop");
    setAspect(null);
    setCrop({ x: size.w * 0.08, y: size.h * 0.08, w: size.w * 0.84, h: size.h * 0.84 });
  };
  const applyAspect = (ratio: number | null) => {
    setAspect(ratio);
    if (!ratio || !crop) return;
    let w = crop.w, h = w / ratio;
    if (h > size.h) { h = size.h * 0.9; w = h * ratio; }
    if (w > size.w) { w = size.w * 0.9; h = w / ratio; }
    setCrop({ x: Math.max(0, Math.min(crop.x, size.w - w)), y: Math.max(0, Math.min(crop.y, size.h - h)), w, h });
  };
  const cropDown = (type: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { type, start: toBaseFromWrap(e), rect: crop };
  };
  const toBaseFromWrap = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
  };
  const cropMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !d.rect || tool !== "crop") return;
    const p = toBaseFromWrap(e);
    const dx = p.x - d.start.x, dy = p.y - d.start.y;
    const r: Rect = { ...d.rect };
    const MIN = 60;
    if (d.type === "move") {
      r.x = Math.max(0, Math.min(size.w - r.w, r.x + dx));
      r.y = Math.max(0, Math.min(size.h - r.h, r.y + dy));
    } else {
      if (d.type.includes("w")) { const nx = Math.max(0, Math.min(r.x + r.w - MIN, r.x + dx)); r.w += r.x - nx; r.x = nx; }
      if (d.type.includes("e")) r.w = Math.max(MIN, Math.min(size.w - r.x, r.w + dx));
      if (d.type.includes("n")) { const ny = Math.max(0, Math.min(r.y + r.h - MIN, r.y + dy)); r.h += r.y - ny; r.y = ny; }
      if (d.type.includes("s")) r.h = Math.max(MIN, Math.min(size.h - r.y, r.h + dy));
      if (aspect) {
        const h = r.w / aspect;
        if (r.y + h <= size.h) r.h = h; else { r.h = size.h - r.y; r.w = r.h * aspect; }
      }
    }
    setCrop(r);
  };
  // Turn the photo a quarter turn. Undo brings the old orientation back (drawings and emoji are cleared by a turn, like a crop would shift them).
  const rotate = () => {
    const base = baseRef.current;
    if (!base) return;
    setLog((l) => [...l, { type: "crop", base, size, strokes, stickers }]);
    const c = document.createElement("canvas");
    c.width = base.height; c.height = base.width;
    const cx = c.getContext("2d")!;
    cx.translate(c.width, 0);
    cx.rotate(Math.PI / 2);
    cx.drawImage(base, 0, 0);
    baseRef.current = c;
    setStrokes([]);
    setStickers([]);
    setSelected(null);
    setSize({ w: c.width, h: c.height });
    setCrop(null);
    haptic(10);
  };
  const applyCrop = () => {
    if (!crop || !baseRef.current) return;
    const base = baseRef.current;
    // Keep the photo as it was, so Undo can bring the crop back
    setLog((l) => [...l, { type: "crop", base, size, strokes, stickers }]);
    const c = document.createElement("canvas");
    c.width = Math.round(crop.w); c.height = Math.round(crop.h);
    c.getContext("2d")!.drawImage(base, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
    baseRef.current = c;
    setStrokes((all) => all.map((s) => ({ ...s, points: s.points.map((p) => ({ x: p.x - crop.x, y: p.y - crop.y })) })));
    setStickers((all) => all.map((s) => ({ ...s, x: s.x - crop.x, y: s.y - crop.y })));
    setSize({ w: c.width, h: c.height });
    setCrop(null);
    setTool("none");
    haptic(10);
  };

  // ----- Export -----
  const exportBlob = (): Promise<Blob> =>
    new Promise((resolve, reject) => {
      if (kind === "video") return resolve(blob);
      const c = document.createElement("canvas");
      c.width = size.w; c.height = size.h;
      const prevSel = selected;
      setSelected(null);
      paint(c.getContext("2d")!);
      setSelected(prevSel);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("export failed"))), "image/jpeg", 0.92);
    });

  const send = async () => {
    setBusy(true);
    try { onSend({ blob: await exportBlob(), mode, seconds }); } finally { setBusy(false); }
  };

  const save = async () => {
    try {
      const out = await exportBlob();
      const ext = kind === "video" ? (out.type.split("/")[1] || "webm").split(";")[0] : "jpg";
      const file = new File([out], `parrel-${Date.now()}.${ext}`, { type: out.type });
      const nav = navigator as any;
      if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file] }); setNotice("Shared to your device"); }
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(out);
        a.download = file.name;
        a.click();
        setNotice("Saved to your downloads");
      }
    } catch { /* cancelled */ }
    setTimeout(() => setNotice(""), 2200);
  };

  const icon = (d: string, cls = "w-5 h-5") => <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} /></svg>;
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  const handle = "absolute w-6 h-6 -m-3 rounded-full bg-white border-2 border-blue-500 touch-none";
  const chip = "h-9 px-3.5 rounded-full text-xs font-bold shrink-0 transition-colors";
  const sendIcon = <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>;

  return (
    <div className="fixed inset-0 z-[240] bg-neutral-950 flex flex-col anim-fade select-none touch-nosel">
      {/* Top: close on the left, save on the right */}
      <header className="flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 shrink-0">
        <button onClick={() => setConfirmDiscard(true)} aria-label="Close" className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center active:bg-white/20">{icon("M6 18L18 6M6 6l12 12")}</button>
        <div className="flex items-center gap-1.5">
          {kind === "image" && <button onClick={undo} disabled={!canUndo} aria-label="Undo" className="h-11 w-11 rounded-full bg-white/10 text-white flex items-center justify-center disabled:opacity-30 active:bg-white/20">{icon("M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6")}</button>}
        </div>
        <button onClick={save} aria-label="Save to device" className="h-11 w-11 md:w-auto md:px-4 rounded-full bg-white/10 text-white text-sm font-semibold flex items-center justify-center gap-1.5 active:bg-white/20">
          {icon("M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4")}<span className="hidden md:inline">Save</span>
        </button>
      </header>

      {/* Stage: the photo or video, with the tools floating at its edge */}
      <div className="relative flex-1 min-h-0">
        <div ref={wrapRef} className="absolute inset-0 flex items-center justify-center px-3 md:px-6">
          {kind === "video" ? (
            <VideoPlayer src={url} className="w-full h-full rounded-2xl" />
          ) : (
            <div className="relative touch-none shadow-2xl shadow-black/60" style={{ width: box.w, height: box.h }}>
              <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="w-full h-full rounded-xl touch-none" />
              {tool === "crop" && crop && (
                <div className="absolute inset-0" onPointerMove={cropMove} onPointerUp={onUp}>
                  <div className="absolute inset-0 bg-black/55 pointer-events-none" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${pct(crop.x, size.w)} ${pct(crop.y, size.h)},${pct(crop.x, size.w)} ${pct(crop.y + crop.h, size.h)},${pct(crop.x + crop.w, size.w)} ${pct(crop.y + crop.h, size.h)},${pct(crop.x + crop.w, size.w)} ${pct(crop.y, size.h)},${pct(crop.x, size.w)} ${pct(crop.y, size.h)})` }} />
                  <div onPointerDown={cropDown("move")} className="absolute border-2 border-white cursor-move touch-none" style={{ left: pct(crop.x, size.w), top: pct(crop.y, size.h), width: pct(crop.w, size.w), height: pct(crop.h, size.h) }}>
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="border border-white/25" />)}</div>
                  </div>
                  {[["nw", crop.x, crop.y], ["ne", crop.x + crop.w, crop.y], ["sw", crop.x, crop.y + crop.h], ["se", crop.x + crop.w, crop.y + crop.h]].map(([t, x, y]) => (
                    <div key={t as string} onPointerDown={cropDown(t as string)} className={handle} style={{ left: pct(x as number, size.w), top: pct(y as number, size.h), cursor: `${t}-resize` }} />
                  ))}
                </div>
              )}
            </div>
          )}
          {!ready && kind === "image" && <div className="skeleton absolute inset-x-6 inset-y-2 rounded-2xl" aria-label="Loading photo" />}
        </div>

      </div>

      {/* Options for the chosen tool. This strip is always the same height, so the photo never jumps when a tool opens. */}
      <div className={`shrink-0 ${kind === "image" ? "h-[104px]" : "h-[16px]"} flex items-center justify-center px-3 overflow-hidden`}>
        {tool === "filters" && ready && baseRef.current && (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar max-w-full anim-fade pt-1">
            {FILTERS.map((f) => <FilterThumb key={f.name} source={baseRef.current!} adjust={f.adjust} label={f.name} on={look.name === f.name} onPick={() => { haptic(6); setLook({ name: f.name, adjust: f.adjust }); }} />)}
          </div>
        )}
        {tool === "adjust" && (() => {
          const cur = SLIDERS.find((x) => x.key === adjTool)!;
          return (
            <div className="w-full max-w-md anim-fade">
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                {SLIDERS.map((x) => <button key={x.key} onClick={() => setAdjTool(x.key)} className={`h-8 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 ${adjTool === x.key ? "bg-white text-black" : "bg-white/12 text-white"}`}>{x.label}</button>)}
              </div>
              <div className="flex items-center gap-3 text-white">
                <input type="range" min={cur.min} max={cur.max} step={1} value={look.adjust[cur.key]} onChange={(e) => setLook((l) => ({ name: "Custom", adjust: { ...l.adjust, [cur.key]: Number(e.target.value) } }))} className="flex-1 accent-white h-8" />
                <span className="w-9 text-right text-[13px] tabular-nums text-white/70">{look.adjust[cur.key]}</span>
              </div>
            </div>
          );
        })()}
        {tool === "draw" && (
          <div className="flex items-center gap-3 anim-fade">
            {COLORS.map((c) => <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`} className={`w-7 h-7 rounded-full border-2 shrink-0 transition-transform ${color === c ? "border-white scale-125" : "border-white/30"}`} style={{ background: c }} />)}
            <input type="range" min={3} max={24} value={brush} onChange={(e) => setBrush(Number(e.target.value))} aria-label="Brush size" className="w-20 md:w-28 accent-white" />
          </div>
        )}
        {tool === "emoji" && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full anim-fade">
            {suggested.map((e) => <button key={e} onClick={() => addSticker(e)} className="text-2xl w-10 h-10 shrink-0 rounded-full bg-white/10 active:bg-white/25" style={{ fontFamily: EMOJI_FONT }}>{e}</button>)}
            <button onClick={() => setLibrary(true)} aria-label="More emoji" className="w-10 h-10 shrink-0 rounded-full bg-white text-black flex items-center justify-center">{icon("M12 5v14m7-7H5")}</button>
            {selected !== null && (
              <>
                <span className="w-px h-6 bg-white/20 mx-1 shrink-0" />
                <button onClick={() => resizeSticker(0.85)} aria-label="Smaller" className="w-10 h-10 shrink-0 rounded-full bg-white/10 text-white flex items-center justify-center">{icon("M20 12H4")}</button>
                <button onClick={() => resizeSticker(1.2)} aria-label="Bigger" className="w-10 h-10 shrink-0 rounded-full bg-white/10 text-white flex items-center justify-center">{icon("M12 5v14m7-7H5")}</button>
                <button onClick={removeSticker} aria-label="Remove sticker" className="w-10 h-10 shrink-0 rounded-full bg-red-500/80 text-white flex items-center justify-center">{icon("M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16")}</button>
              </>
            )}
          </div>
        )}
        {tool === "crop" && (
          <div className="w-full max-w-md flex items-center gap-1.5 anim-fade">
            <button onClick={() => { setCrop(null); setTool("none"); }} aria-label="Cancel crop" className="w-10 h-10 shrink-0 rounded-full bg-white/10 text-white flex items-center justify-center active:bg-white/20">{icon("M6 18L18 6M6 6l12 12")}</button>
            <div className="flex-1 min-w-0 grid grid-cols-4 gap-1.5">
              {ASPECTS.map((a) => <button key={a.label} onClick={() => applyAspect(a.ratio)} className={`h-9 rounded-full text-xs font-bold transition-colors ${aspect === a.ratio ? "bg-white text-black" : "bg-white/10 text-white"}`}>{a.label}</button>)}
            </div>
            <button onClick={applyCrop} aria-label="Apply crop" className="w-10 h-10 shrink-0 rounded-full bg-[var(--accent)] text-white flex items-center justify-center active:scale-95">{icon("M5 13l4 4L19 7")}</button>
          </div>
        )}
      </div>

      {kind === "image" && ready && (
        <nav className="shrink-0 grid grid-cols-6 px-1 pb-1 border-t border-white/10 text-white" aria-label="Edit tools">
          {([
            ["crop", "Crop", "M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14", () => (tool === "crop" ? setTool("none") : startCrop())],
            ["rotate", "Rotate", "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15", rotate],
            ["filters", "Filters", "M12 3v3m0 12v3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1M3 12h3m12 0h3M5.6 18.4l2.1-2.1m8.6-8.6l2.1-2.1", () => { setCrop(null); setTool(tool === "filters" ? "none" : "filters"); }],
            ["adjust", "Adjust", "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M10 10v4M16 16v4", () => { setCrop(null); setTool(tool === "adjust" ? "none" : "adjust"); }],
            ["draw", "Draw", "M15.232 5.232l3.536 3.536M9 13l6.768-6.768a2.5 2.5 0 113.536 3.536L12.536 16.536 8 18l1-5z", () => { setCrop(null); setTool(tool === "draw" ? "none" : "draw"); }],
            ["emoji", "Emoji", "M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", () => { setCrop(null); setTool(tool === "emoji" ? "none" : "emoji"); }],
          ] as [string, string, string, () => void][]).map(([k, label, d, fn]) => (
            <button key={k} onClick={fn} className={`flex flex-col items-center gap-1 py-2 active:opacity-60 ${tool === k ? "text-white" : "text-white/55"}`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={tool === k ? 2.2 : 1.8} d={d} /></svg>
              <span className="text-[11px] font-semibold">{label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Bottom: retake and the view option on the left, send on the right */}
      <footer className="shrink-0 px-3 md:px-6 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl flex items-center gap-2">
          {onRetake && (
            <button onClick={onRetake} aria-label="Retake" className="h-12 w-12 md:w-auto md:px-5 rounded-full bg-white/10 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0 active:bg-white/20">
              {icon("M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15")}<span className="hidden md:inline">Retake</span>
            </button>
          )}
          {!hideViewMode && <ViewModePicker mode={mode} seconds={seconds} allowTimer={kind === "image"} onChange={(m, s) => { setMode(m); setSeconds(s); }} dark floating />}
          <div className="flex-1" />
          <button onClick={send} disabled={busy || (kind === "image" && !ready)} className="h-12 px-6 rounded-full bg-[var(--accent)] text-white font-bold flex items-center gap-2 active:scale-95 transition disabled:opacity-50 shrink-0">
            {busy ? "..." : doneLabel}
            {doneLabel === "Send" && sendIcon}
          </button>
        </div>
      </footer>

      {notice && <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-white text-black text-sm font-semibold anim-pop">{notice}</div>}
      {library && <EmojiLibrary closeOnPick onPick={addSticker} onClose={() => setLibrary(false)} />}

      {/* Discard warning */}
      {confirmDiscard && (
        <div data-overlay className="absolute inset-0 z-10 bg-black/70 flex items-center justify-center p-6 anim-fade" onClick={() => setConfirmDiscard(false)}>
          <div className="w-full max-w-sm bg-white dark:bg-[#191947] text-gray-900 dark:text-white rounded-2xl overflow-hidden anim-pop" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 text-center">
              <h3 className="font-bold text-lg">Discard this {kind === "video" ? "video" : "photo"}?</h3>
              <p className="text-sm text-gray-500 mt-1">If you go back now, you will lose it and any edits you made.</p>
            </div>
            <button onClick={() => { haptic([10, 30, 10]); onCancel(); }} className="w-full py-3.5 border-t border-gray-200 dark:border-gray-700 text-red-500 font-bold">Discard</button>
            <button onClick={() => setConfirmDiscard(false)} className="w-full py-3.5 border-t border-gray-200 dark:border-gray-700 font-semibold">Keep editing</button>
          </div>
        </div>
      )}
    </div>
  );
}

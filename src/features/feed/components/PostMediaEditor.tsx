"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { haptics } from "@/lib/haptics";

// Draw and emoji markup reuses the editor from the chat
const MarkupEditor = dynamic(() => import("@/features/chat/media/MediaEditor"), { ssr: false });

interface Props {
  file: File;
  onDone: (file: File) => void;
  onCancel: () => void;
}

interface Adjust { brightness: number; contrast: number; saturation: number; warmth: number; fade: number; vignette: number }
const ZERO: Adjust = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, fade: 0, vignette: 0 };

const FILTERS: { name: string; adjust: Adjust }[] = [
  { name: "Original", adjust: ZERO },
  { name: "Vivid", adjust: { ...ZERO, contrast: 16, saturation: 34 } },
  { name: "Warm", adjust: { ...ZERO, warmth: 34, saturation: 10, brightness: 4 } },
  { name: "Cool", adjust: { ...ZERO, warmth: -32, contrast: 6 } },
  { name: "Noir", adjust: { ...ZERO, saturation: -100, contrast: 24 } },
  { name: "Fade", adjust: { ...ZERO, fade: 45, contrast: -12, saturation: -14 } },
  { name: "Rose", adjust: { ...ZERO, warmth: 14, saturation: 18, fade: 14, vignette: 18 } },
  { name: "Drama", adjust: { ...ZERO, contrast: 30, brightness: -6, vignette: 42 } },
];

const ASPECTS: { label: string; ratio: number | null }[] = [
  { label: "Original", ratio: null },
  { label: "1:1", ratio: 1 },
  { label: "4:5", ratio: 0.8 },
  { label: "3:4", ratio: 0.75 },
  { label: "16:9", ratio: 16 / 9 },
];

const SLIDERS: { key: keyof Adjust; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: -60, max: 60 },
  { key: "contrast", label: "Contrast", min: -60, max: 60 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "warmth", label: "Warmth", min: -60, max: 60 },
  { key: "fade", label: "Fade", min: 0, max: 100 },
  { key: "vignette", label: "Vignette", min: 0, max: 100 },
];

function applyAdjust(ctx: CanvasRenderingContext2D, w: number, h: number, a: Adjust) {
  if (Object.values(a).every((v) => v === 0)) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const br = a.brightness * 2.55;
  const ct = 1 + a.contrast / 100;
  const st = 1 + a.saturation / 100;
  const wm = a.warmth * 0.55;
  const fd = (a.fade / 100) * 0.3;
  const vg = a.vignette / 100;
  const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    r += br; g += br; b += br;
    r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128;
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * st; g = gray + (g - gray) * st; b = gray + (b - gray) * st;
    r += wm; b -= wm;
    if (fd) { r = r * (1 - fd) + 70 * fd; g = g * (1 - fd) + 70 * fd; b = b * (1 - fd) + 70 * fd; }
    if (vg) {
      const x = p % w, y = (p / w) | 0;
      const k = 1 - vg * Math.pow(Math.hypot(x - cx, y - cy) / maxD, 2.2) * 1.1;
      r *= k; g *= k; b *= k;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
}

type Tab = "filters" | "adjust" | "crop";

// A small preview of each filter on the real photo, so a look can be chosen by eye
function FilterThumb({ source, adjust, label, on, onPick }: { source: ImageBitmap; adjust: Adjust; label: string; on: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const S = 96;
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const k = Math.max(S / source.width, S / source.height);
    ctx.drawImage(source, (S - source.width * k) / 2, (S - source.height * k) / 2, source.width * k, source.height * k);
    applyAdjust(ctx, S, S, adjust);
  }, [source, adjust]);
  return (
    <button onClick={onPick} className="shrink-0 w-[68px] flex flex-col items-center gap-1.5 press">
      <canvas ref={ref} className={`w-[68px] h-[68px] rounded-xl ${on ? "ring-2 ring-white" : "opacity-90"}`} />
      <span className={`text-[11px] font-semibold ${on ? "text-white" : "text-white/60"}`}>{label}</span>
    </button>
  );
}

/** A proper photo editor for posts: filters, light and colour, crop with zoom and straighten, rotate and flip, plus draw and emoji. */
export default function PostMediaEditor({ file, onDone, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState(file.name);
  const [tab, setTab] = useState<Tab>("filters");
  const [tool, setTool] = useState<keyof Adjust>("brightness");
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [filter, setFilter] = useState("Original");
  const [adjust, setAdjust] = useState<Adjust>(ZERO);
  const [quarter, setQuarter] = useState(0);
  const [flip, setFlip] = useState(false);
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [aspect, setAspect] = useState<number | null>(null);
  const [markup, setMarkup] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (f: Blob, label: string) => {
    try {
      const bmp = await createImageBitmap(f);
      setSource((old) => { old?.close?.(); return bmp; });
      setName(label);
    } catch {
      setError("This photo could not be opened for editing.");
    }
  }, []);
  useEffect(() => { load(file, file.name); }, [file, load]);

  const reset = () => { setFilter("Original"); setAdjust(ZERO); setQuarter(0); setFlip(false); setAngle(0); setZoom(1); setPanX(0); setPanY(0); setAspect(null); haptics.tap(); };

  // Draws the whole edit onto a canvas at the wanted size
  const render = useCallback((canvas: HTMLCanvasElement, maxSide: number) => {
    if (!source) return;
    const turned = quarter % 2 === 1;
    const bw = turned ? source.height : source.width;
    const bh = turned ? source.width : source.height;
    const ratio = aspect ?? bw / bh;
    let W = ratio >= 1 ? maxSide : Math.round(maxSide * ratio);
    let H = ratio >= 1 ? Math.round(maxSide / ratio) : maxSide;
    // Never make it bigger than the photo really is
    const cap = Math.min(1, Math.max(bw, bh) / maxSide);
    W = Math.max(2, Math.round(W * cap)); H = Math.max(2, Math.round(H * cap));
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    const th = (Math.abs(angle) * Math.PI) / 180;
    const cover = Math.max((W * Math.cos(th) + H * Math.sin(th)) / bw, (W * Math.sin(th) + H * Math.cos(th)) / bh) * zoom;
    ctx.save();
    ctx.translate(W / 2 + panX * W * 0.5, H / 2 + panY * H * 0.5);
    ctx.rotate((angle * Math.PI) / 180 + (quarter * Math.PI) / 2);
    ctx.scale(flip ? -1 : 1, 1);
    const s = cover;
    ctx.drawImage(source, (-source.width * s) / 2, (-source.height * s) / 2, source.width * s, source.height * s);
    ctx.restore();
    applyAdjust(ctx, W, H, adjust);
  }, [source, quarter, flip, angle, zoom, panX, panY, aspect, adjust]);

  // The preview is smaller than the saved photo so sliders stay smooth
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !source) return;
    const id = requestAnimationFrame(() => render(c, 900));
    return () => cancelAnimationFrame(id);
  }, [render, source]);

  const done = async () => {
    if (saving) return;
    setSaving(true);
    haptics.success();
    try {
      const c = document.createElement("canvas");
      render(c, 1600);
      const blob: Blob | null = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
      if (!blob) throw new Error("no blob");
      onDone(new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
    } catch {
      setError("Could not save the edit. Please try again.");
      setSaving(false);
    }
  };

  // Hand the current look to the draw and emoji editor, and carry on from what it returns
  const openMarkup = async () => {
    const c = document.createElement("canvas");
    render(c, 1600);
    const blob: Blob | null = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.92));
    if (blob) setMarkup(blob);
  };

  const dirty = useMemo(() => filter !== "Original" || Object.values(adjust).some(Boolean) || quarter !== 0 || flip || angle !== 0 || zoom !== 1 || panX !== 0 || panY !== 0 || aspect !== null, [filter, adjust, quarter, flip, angle, zoom, panX, panY, aspect]);

  const chip = (on: boolean) => `h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 press transition-colors ${on ? "bg-white text-black" : "bg-white/12 text-white"}`;
  const slider = (label: string, value: number, min: number, max: number, set: (n: number) => void, step = 1) => (
    <label key={label} className="flex items-center gap-3 text-xs">
      <span className="w-[78px] shrink-0 text-white/80 font-semibold">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} onDoubleClick={() => set(min < 0 ? 0 : min === 0 ? 0 : 1)} className="flex-1 accent-white h-6" />
      <span className="w-9 text-right tabular-nums text-white/70">{Number.isInteger(value) ? value : value.toFixed(1)}</span>
    </label>
  );

  return createPortal(
    <div className="fixed inset-0 z-[600] bg-[#000011] text-white flex flex-col select-none anim-fade" role="dialog" aria-modal="true" aria-label="Edit photo">
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[1fr_auto_1fr] items-center">
        <button onClick={() => { haptics.tap(); onCancel(); }} aria-label="Cancel" className="w-10 h-10 rounded-full flex items-center justify-center press">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        <div className="flex items-center gap-1">
          <button onClick={reset} disabled={!dirty} className="h-9 px-3 rounded-full text-[14px] font-semibold disabled:opacity-30 press">Reset</button>
        </div>
        <div className="flex justify-end">
          <button onClick={done} disabled={saving || !source} className="h-9 px-5 rounded-full bg-white text-black text-[15px] font-bold disabled:opacity-50 press">{saving ? "Saving..." : "Done"}</button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-3">
        {source ? <canvas ref={canvasRef} className="max-w-full max-h-full rounded-xl shadow-2xl touch-none" onPointerDown={(e) => { if (tab !== "crop" || zoom <= 1) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: panX, py: panY }; }} onPointerMove={(e) => { const d = drag.current; if (!d) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setPanX(Math.max(-1, Math.min(1, d.px + ((e.clientX - d.x) / r.width) * 2))); setPanY(Math.max(-1, Math.min(1, d.py + ((e.clientY - d.y) / r.height) * 2))); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} /> : <p className="text-white/60 text-sm">{error || "Opening photo..."}</p>}
      </div>

      <div className="shrink-0 border-t border-white/10 pb-[max(0.5rem,env(safe-area-inset-bottom))]" style={{ background: "rgba(0,0,17,.9)" }}>
        <div className="px-3 pt-3 h-[150px] overflow-hidden">
          {tab === "filters" && source && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 pt-1">
              {FILTERS.map((f) => <FilterThumb key={f.name} source={source} adjust={f.adjust} label={f.name} on={filter === f.name} onPick={() => { haptics.select(); setFilter(f.name); setAdjust(f.adjust); }} />)}
            </div>
          )}
          {tab === "adjust" && (
            <div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3">
                {SLIDERS.map((s) => <button key={s.key} onClick={() => { haptics.select(); setTool(s.key); }} className={chip(tool === s.key)}>{s.label}{adjust[s.key] !== 0 ? <span className="ml-1.5 opacity-60">{adjust[s.key]}</span> : null}</button>)}
              </div>
              {(() => {
                const cur = SLIDERS.find((x) => x.key === tool)!;
                return (
                  <div className="px-1">
                    <div className="flex justify-between text-[12px] text-white/60 font-semibold mb-1"><span>{cur.label}</span><span className="tabular-nums text-white">{adjust[cur.key]}</span></div>
                    <input type="range" min={cur.min} max={cur.max} step={1} value={adjust[cur.key]} onChange={(e) => { setFilter("Custom"); setAdjust((a) => ({ ...a, [cur.key]: Number(e.target.value) })); }} onDoubleClick={() => setAdjust((a) => ({ ...a, [cur.key]: 0 }))} className="w-full accent-white h-8" />
                  </div>
                );
              })()}
            </div>
          )}
          {tab === "crop" && (
            <div className="space-y-1.5">
              <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
                {ASPECTS.map((a) => <button key={a.label} onClick={() => { haptics.select(); setAspect(a.ratio); setPanX(0); setPanY(0); }} className={chip(aspect === a.ratio)}>{a.label}</button>)}
                <span className="w-px h-6 bg-white/20 shrink-0" />
                <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 3) % 4); }} aria-label="Rotate left" className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12M3 10l4-4M3 10l4 4" /></svg></button>
                <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 1) % 4); }} aria-label="Rotate right" className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ transform: "scaleX(-1)" }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12M3 10l4-4M3 10l4 4" /></svg></button>
                <button onClick={() => { haptics.tap(); setFlip((f) => !f); }} aria-label="Flip" className={`h-9 px-3 rounded-full text-[13px] font-semibold flex items-center justify-center press shrink-0 ${flip ? "bg-white text-black" : "bg-white/12"}`}>Flip</button>
              </div>
              {slider("Straighten", angle, -20, 20, setAngle, 0.5)}
              {slider("Zoom", zoom, 1, 3, setZoom, 0.05)}
              <p className="text-[11px] text-white/50">{zoom > 1 ? "Drag the photo to move it." : "Zoom in to move the photo."}</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-4 px-2 pt-1">
          {([["filters", "Filters", "M12 3v3m0 12v3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1M3 12h3m12 0h3M5.6 18.4l2.1-2.1m8.6-8.6l2.1-2.1"], ["adjust", "Adjust", "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M10 10v4M16 16v4"], ["crop", "Crop", "M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14"]] as [Tab, string, string][]).map(([k, label, d]) => (
            <button key={k} onClick={() => { haptics.select(); setTab(k); }} className={`flex flex-col items-center gap-1 py-1.5 press ${tab === k ? "text-white" : "text-white/50"}`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={tab === k ? 2.2 : 1.8} d={d} /></svg>
              <span className="text-[11px] font-semibold">{label}</span>
            </button>
          ))}
          <button onClick={openMarkup} disabled={!source} className="flex flex-col items-center gap-1 py-1.5 press text-white/50 disabled:opacity-40">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15.2 5.8l3 3M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z" /></svg>
            <span className="text-[11px] font-semibold">Draw</span>
          </button>
        </div>
      </div>

      {markup && (
        <div className="fixed inset-0 z-[610]">
          <MarkupEditor
            kind="image"
            blob={markup}
            hideViewMode
            doneLabel="Apply"
            onSend={async (r) => { await load(r.blob, name); setMarkup(null); setFilter("Original"); setAdjust(ZERO); setQuarter(0); setFlip(false); setAngle(0); setZoom(1); setPanX(0); setPanY(0); setAspect(null); }}
            onCancel={() => setMarkup(null)}
          />
        </div>
      )}
    </div>,
    document.body
  );
}

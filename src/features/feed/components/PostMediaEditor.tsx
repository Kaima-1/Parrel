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

/** A proper photo editor for posts: filters, light and colour, crop with zoom and straighten, rotate and flip, plus draw and emoji. */
export default function PostMediaEditor({ file, onDone, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState(file.name);
  const [tab, setTab] = useState<Tab>("filters");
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
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between">
        <button onClick={() => { haptics.tap(); onCancel(); }} className="h-10 px-3 text-[16px] font-semibold press">Cancel</button>
        <div className="flex items-center gap-1">
          <button onClick={reset} disabled={!dirty} className="h-10 px-3 text-[15px] font-semibold disabled:opacity-30 press">Reset</button>
          <button onClick={done} disabled={saving || !source} className="h-10 px-5 rounded-full bg-white text-black text-[15px] font-bold disabled:opacity-50 press">{saving ? "Saving..." : "Done"}</button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-3">
        {source ? <canvas ref={canvasRef} className="max-w-full max-h-full rounded-xl shadow-2xl" /> : <p className="text-white/60 text-sm">{error || "Opening photo..."}</p>}
      </div>

      <div className="shrink-0 glass border-t border-white/10 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ background: "rgba(0,0,17,.78)" }}>
        <div className="px-3 pt-3 min-h-[132px]">
          {tab === "filters" && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {FILTERS.map((f) => <button key={f.name} onClick={() => { haptics.select(); setFilter(f.name); setAdjust(f.adjust); }} className={chip(filter === f.name)}>{f.name}</button>)}
            </div>
          )}
          {tab === "adjust" && (
            <div className="space-y-1 max-h-[170px] overflow-y-auto no-scrollbar">
              {SLIDERS.map((s) => slider(s.label, adjust[s.key], s.min, s.max, (n) => { setFilter("Custom"); setAdjust((a) => ({ ...a, [s.key]: n })); }))}
            </div>
          )}
          {tab === "crop" && (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
                {ASPECTS.map((a) => <button key={a.label} onClick={() => { haptics.select(); setAspect(a.ratio); setPanX(0); setPanY(0); }} className={chip(aspect === a.ratio)}>{a.label}</button>)}
                <span className="w-px h-6 bg-white/20 shrink-0" />
                <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 3) % 4); }} aria-label="Rotate left" className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12H8M3 10l4-4M3 10l4 4" transform="rotate(0)" /></svg></button>
                <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 1) % 4); }} aria-label="Rotate right" className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ transform: "scaleX(-1)" }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12H8M3 10l4-4M3 10l4 4" /></svg></button>
                <button onClick={() => { haptics.tap(); setFlip((f) => !f); }} aria-label="Flip" className={`w-9 h-9 rounded-full flex items-center justify-center press shrink-0 ${flip ? "bg-white text-black" : "bg-white/12"}`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v18M8 7L3 12l5 5V7zm8 0l5 5-5 5V7z" /></svg></button>
              </div>
              <div className="space-y-0.5">
                {slider("Straighten", angle, -20, 20, setAngle, 0.5)}
                {slider("Zoom", zoom, 1, 3, setZoom, 0.05)}
                {slider("Move left/right", panX, -1, 1, setPanX, 0.02)}
                {slider("Move up/down", panY, -1, 1, setPanY, 0.02)}
              </div>
            </div>
          )}
        </div>

        <div className="mt-2 px-3 flex items-center justify-between">
          <div className="flex gap-1 p-1 rounded-full bg-white/10">
            {([["filters", "Filters"], ["adjust", "Adjust"], ["crop", "Crop"]] as [Tab, string][]).map(([k, label]) => (
              <button key={k} onClick={() => { haptics.select(); setTab(k); }} className={`h-9 px-4 rounded-full text-[13px] font-bold transition-colors ${tab === k ? "bg-white text-black" : "text-white/80"}`}>{label}</button>
            ))}
          </div>
          <button onClick={openMarkup} disabled={!source} className="h-9 px-4 rounded-full bg-white/12 text-[13px] font-bold press disabled:opacity-40">Draw and emoji</button>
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

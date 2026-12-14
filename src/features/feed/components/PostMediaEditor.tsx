"use client";

import FilterThumb from "@/components/media/FilterThumb";
import { applyAdjust, FILTERS, SLIDERS, ZERO, type Adjust } from "@/lib/photoLook";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import MarkupLayer from "@/features/media/MarkupLayer";
import TextComposer from "@/features/media/TextComposer";
import CropFrame, { FULL_BOX, fitBox, isFullBox, type CropBox } from "@/features/media/CropFrame";
import { EDIT_ICON } from "@/features/media/editorIcons";
import { confirmAsk } from "@/lib/confirm";
import { drawStrokes, drawTexts, type Stroke, type StrokeKind, type TextItem } from "@/features/media/markup";
import { useEditHistory } from "@/features/media/useEditHistory";
import { useMarkupEditor } from "@/hooks/useMarkupEditor";
import DrawPanel from "@/features/media/DrawPanel";
import { ApplyTool, DonePill, HdChip, UndoRedo } from "@/features/media/EditorControls";

interface Props {
  file: File;
  onDone: (file: File) => void;
  onCancel: () => void;
  /** Opened from the chat tray: shows the HD chip (original quality) in the top bar */
  hd?: boolean;
  onHd?: (v: boolean) => void;
  /** The Done pill reads this instead (the camera flow says Send) */
  doneLabel?: string;
  /** Extra row above the tool strip, e.g. Retake and the view-once picker in the camera flow */
  footer?: ReactNode;
}



// The crop border can be dragged freely, or locked to one of these shapes
const ASPECTS: { key: string; label: string; ratio: number | null | "orig" }[] = [
  { key: "free", label: "Free", ratio: null },
  { key: "orig", label: "Original", ratio: "orig" },
  { key: "1:1", label: "1:1", ratio: 1 },
  { key: "4:5", label: "4:5", ratio: 0.8 },
  { key: "3:4", label: "3:4", ratio: 0.75 },
  { key: "16:9", label: "16:9", ratio: 16 / 9 },
];



type Tab = "filters" | "adjust" | "crop" | "text" | "draw";


/** A proper photo editor for posts: filters, light and colour, crop with zoom and straighten, rotate and flip, plus words you type on the photo and drawing. */
export default function PostMediaEditor({ file, onDone, onCancel, hd, onHd, doneLabel = "Done", footer }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState(file.name);
  const [tab, setTab] = useState<Tab | null>(null);
  // The edit snapshot taken when a tool was opened; other tools stay locked until the tick applies it
  const [modeStart, setModeStart] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [tool, setTool] = useState<keyof Adjust>("brightness");
  const [filter, setFilter] = useState("Original");
  const [adjust, setAdjust] = useState<Adjust>(ZERO);
  const [quarter, setQuarter] = useState(0);
  const [flip, setFlip] = useState(false);
  const [angle, setAngle] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [aspectKey, setAspectKey] = useState("free");
  const [box, setBox] = useState<CropBox>(FULL_BOX);
  const stageRef = useRef<HTMLDivElement>(null);
  const kbRef = useRef<HTMLInputElement>(null);
  // Composer for text editing: which text item is being edited
  const [composer, setComposer] = useState<{ id: number | null } | null>(null);

  // Markup state: words and drawing live on the picture frame, so they stay in place while the look changes
  const markupEditor = useMarkupEditor();
  const { texts, setTexts, strokes, setStrokes, penColor, setPenColor, pen, setPen, drawKind, setDrawKind, drawEmoji, setDrawEmoji, nextId, markupRef, snapshot: markupSnapshot, history: markupHistory } = markupEditor;
  // One undo and redo for everything: looks, crop, words and drawing
  const snap = useMemo(() => ({ filter, adjust, quarter, flip, angle, zoom, panX, panY, aspectKey, box, texts, strokes }), [filter, adjust, quarter, flip, angle, zoom, panX, panY, aspectKey, box, texts, strokes]);
  const history = useEditHistory(snap, (v) => {
    setFilter(v.filter); setAdjust(v.adjust); setQuarter(v.quarter); setFlip(v.flip); setAngle(v.angle); setZoom(v.zoom); setPanX(v.panX); setPanY(v.panY);
    setAspectKey(v.aspectKey); setBox(v.box); setTexts(v.texts); setStrokes(v.strokes);
  });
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

  const reset = () => {
    setFilter("Original"); setAdjust(ZERO); setQuarter(0); setFlip(false); setAngle(0); setZoom(1); setPanX(0); setPanY(0); setAspectKey("free"); setBox(FULL_BOX);
    setTexts([]); setStrokes([]); nextId.current = 1;
    history.clear(); markupHistory.clear();
    setComposer(null); setModeStart(null);
    haptics.tap();
  };

  // Draws the whole edit onto a canvas at the wanted size
  const render = useCallback((canvas: HTMLCanvasElement, maxSide: number, withMarkup = false) => {
    if (!source) return;
    const turned = quarter % 2 === 1;
    const bw = turned ? source.height : source.width;
    const bh = turned ? source.width : source.height;
    const ratio = bw / bh;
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
    // The preview shows words and drawing on a layer above it; only the saved photo has them painted in
    if (withMarkup) { drawStrokes(ctx, markupRef.current.strokes, W, H); drawTexts(ctx, markupRef.current.texts, W, H); }
  }, [source, quarter, flip, angle, zoom, panX, panY, adjust]);

  // The preview is smaller than the saved photo so sliders stay smooth
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !source) return;
    const id = requestAnimationFrame(() => render(c, 900));
    return () => cancelAnimationFrame(id);
  }, [render, source]);

  // Two fingers on the photo in crop mode: pinch to zoom, move both to slide it
  const live = useRef({ zoom, panX, panY });
  live.current = { zoom, panX, panY };
  useEffect(() => {
    const el = stageRef.current;
    if (!el || tab !== "crop") return;
    let d0 = 0, z0 = 1, px0 = 0, py0 = 0, mx = 0, my = 0, on = false;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
    const mid = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      on = true; d0 = dist(e.touches); z0 = live.current.zoom; px0 = live.current.panX; py0 = live.current.panY;
      const m = mid(e.touches); mx = m.x; my = m.y;
      e.preventDefault();
    };
    const move = (e: TouchEvent) => {
      if (!on || e.touches.length < 2) return;
      e.preventDefault();
      const r = canvasRef.current?.getBoundingClientRect();
      if (!r || !r.width) return;
      const z = Math.min(4, Math.max(1, z0 * (dist(e.touches) / d0)));
      const m = mid(e.touches);
      const lim = z - 1;
      setZoom(Math.round(z * 100) / 100);
      setPanX(Math.max(-lim, Math.min(lim, px0 + (2 * (m.x - mx)) / r.width)));
      setPanY(Math.max(-lim, Math.min(lim, py0 + (2 * (m.y - my)) / r.height)));
    };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) on = false; };
    el.addEventListener("touchstart", start, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); };
  }, [tab]);
  // Zooming out never leaves the photo off to one side
  useEffect(() => {
    const lim = zoom - 1;
    setPanX((p) => Math.max(-lim, Math.min(lim, p)));
    setPanY((p) => Math.max(-lim, Math.min(lim, p)));
  }, [zoom]);

  const done = async () => {
    if (saving) return;
    setSaving(true);
    haptics.success();
    try {
      const c = document.createElement("canvas");
      render(c, hd ? 3000 : 1600, true);
      let out = c;
      if (!isFullBox(box)) {
        const sx = Math.round(box.x * c.width), sy = Math.round(box.y * c.height);
        const sw = Math.max(2, Math.min(c.width - sx, Math.round(box.w * c.width))), sh = Math.max(2, Math.min(c.height - sy, Math.round(box.h * c.height)));
        out = document.createElement("canvas");
        out.width = sw; out.height = sh;
        out.getContext("2d")?.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
      }
      const blob: Blob | null = await new Promise((res) => out.toBlob(res, "image/jpeg", hd ? 0.96 : 0.9));
      if (!blob) throw new Error("no blob");
      onDone(new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
    } catch {
      setError("Could not save the edit. Please try again.");
      setSaving(false);
    }
  };

  // The Text button opens the keyboard first, right inside the tap (iPhone only allows that), then the text page takes it over
  const openText = (id: number | null = null) => {
    kbRef.current?.focus();
    setComposer({ id });
  };
  const editing = composer?.id != null ? texts.find((t) => t.id === composer.id) ?? null : null;

  const dirty = useMemo(() => filter !== "Original" || Object.values(adjust).some(Boolean) || quarter !== 0 || flip || angle !== 0 || zoom !== 1 || panX !== 0 || panY !== 0 || !isFullBox(box) || texts.length > 0 || strokes.length > 0, [filter, adjust, quarter, flip, angle, zoom, panX, panY, box, texts, strokes]);
  // The active tool has changes that have not been applied with the tick yet
  const modeDirty = useMemo(() => modeStart != null && JSON.stringify(snap) !== modeStart, [modeStart, snap]);
  // Tools are exclusive: opening one dims the rest, and another one only opens once this one has no pending change
  const openMode = (k: Tab) => {
    if (tab === k && modeStart != null) { setPanel(true); haptics.select(); return; }
    if (tab && modeStart && JSON.stringify(snap) !== modeStart) { haptics.warning(); return; }
    setModeStart(JSON.stringify(snap));
    setTab(k);
    setPanel(true);
    haptics.select();
  };
  const applyMode = () => {
    haptics.success();
    setModeStart(null);
    setTab(null);
    setPanel(false);
    setComposer(null);
  };
  const closeEditor = async () => {
    if (dirty && !(await confirmAsk({ title: "Discard your changes?", confirmLabel: "Discard", danger: true }))) return;
    haptics.tap();
    onCancel();
  };
  const frameRatio = source ? (quarter % 2 === 1 ? source.height / source.width : source.width / source.height) : 1;
  const lockRatio = (() => { const a = ASPECTS.find((x) => x.key === aspectKey); return !a || a.ratio === null ? null : a.ratio === "orig" ? frameRatio : a.ratio; })();

  const chip = (on: boolean) => `h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 press transition-colors ${on ? "bg-white/90 text-black" : "bg-white/10 text-white backdrop-blur-xl border border-white/15"}`;
  const slider = (label: string, value: number, min: number, max: number, set: (n: number) => void, step = 1) => (
    <label key={label} className="flex items-center gap-3 text-xs">
      <span className="w-[78px] shrink-0 text-white/80 font-semibold">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} onDoubleClick={() => set(min < 0 ? 0 : min === 0 ? 0 : 1)} className="flex-1 accent-white h-6" />
      <span className="w-9 text-right tabular-nums text-white/70">{Number.isInteger(value) ? value : value.toFixed(1)}</span>
    </label>
  );

  const ADJ_ICON: Record<string, string> = {
    brightness: "M12 3v2m0 14v2M5.6 5.6l1.4 1.4m10 10l1.4 1.4M3 12h2m14 0h2M5.6 18.4L7 17m10-10l1.4-1.4M16 12a4 4 0 11-8 0 4 4 0 018 0z",
    contrast: "M12 3a9 9 0 100 18V3z M12 3a9 9 0 010 18",
    saturation: "M12 3.5s6 6.2 6 10.5a6 6 0 11-12 0C6 9.7 12 3.5 12 3.5z",
    warmth: "M14 14.76V5a2 2 0 10-4 0v9.76a4 4 0 104 0z",
    fade: "M4 6h16M4 10h16M4 14h12M4 18h8",
    vignette: "M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M4 4h16v16H4z",
  };
  const tools: { k: Tab; label: string; d: string }[] = [
    { k: "adjust", label: "Adjust", d: EDIT_ICON.adjust },
    { k: "crop", label: "Crop", d: EDIT_ICON.crop },
    { k: "filters", label: "Filter", d: EDIT_ICON.filter },
    { k: "text", label: "Text", d: EDIT_ICON.text },
    { k: "draw", label: "Draw", d: EDIT_ICON.draw },
  ];
  const curSlider = SLIDERS.find((x) => x.key === tool)!;

  return createPortal(
    <div className="fixed inset-0 z-[600] bg-[#000017] text-white flex flex-col select-none anim-fade" role="dialog" aria-modal="true" aria-label="Edit photo">
      {/* Top: close on the left. In any tool the round tick applies it; the Done pill saves the photo. */}
      {(() => {
        const inTool = tab != null;
        const title = tab === "crop" ? "Crop" : tab === "draw" ? "Draw" : tab === "text" ? "Text" : "Edit photo";
        return (
          <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <button onClick={closeEditor} aria-label="Cancel" className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              {onHd && <HdChip on={!!hd} onChange={onHd} compact />}
            </div>
            <p className="min-w-0 truncate text-center text-[15px] font-bold">{title}</p>
            <div className="flex items-center gap-1.5 shrink-0">
              <UndoRedo undo={history.undo} redo={history.redo} canUndo={history.canUndo} canRedo={history.canRedo} disabled={saving} />
              {inTool
                ? <ApplyTool onClick={applyMode} label="Apply" />
                : <DonePill onClick={done} disabled={saving || !source} busyText={saving ? (doneLabel === "Send" ? "..." : "Saving...") : undefined} label={doneLabel} />}
            </div>
          </div>
        );
      })()}

      {/* The picture, as large as it can be */}
      <div ref={stageRef} className="relative flex-1 min-h-0 flex items-center justify-center px-2" onClick={() => { if (tab) setPanel((v) => !v); }}>
        {source ? <canvas ref={canvasRef} className="max-w-full max-h-full rounded-[28px] touch-none" onClick={(e) => e.stopPropagation()} /> : <div className="skeleton w-48 h-64 rounded-2xl" />}
        {source && (
          <MarkupLayer target={canvasRef} texts={texts} setTexts={setTexts} strokes={strokes} setStrokes={setStrokes}
            mode={tab === "draw" ? "draw" : tab === "text" ? "text" : "off"} color={penColor} kind={drawKind} emoji={drawEmoji} brush={pen} hideId={composer?.id ?? null}
            onEdit={(id) => { openMode("text"); openText(id); }} onBackgroundTap={() => { if (tab) setPanel((v) => !v); }} />
        )}
        {source && <CropFrame target={canvasRef} box={box} setBox={setBox} ratio={lockRatio} active={tab === "crop"} />}
      </div>
      {error && <p className="text-center text-sm text-red-400 px-4 pb-1">{error}</p>}

      {/* Options for the chosen tool: a glass sheet above the tool strip */}
      <div className="shrink-0 w-full md:max-w-[620px] md:mx-auto">
        {tab && panel && (
          <div className="mx-2 mb-2 rounded-[28px] bg-white/[0.08] backdrop-blur-2xl border border-white/10 px-3 pt-3 pb-3 anim-pop">
            {tab === "filters" && source && (
              <div className="flex gap-2.5 snap-x no-scrollbar [touch-action:pan-y] py-1 px-1">
                {FILTERS.map((f) => <FilterThumb key={f.name} source={source} adjust={f.adjust} label={f.name} on={filter === f.name} onPick={() => { haptics.select(); setFilter(f.name); setAdjust(f.adjust); }} />)}
              </div>
            )}
            {tab === "adjust" && (
              <div>
                <div className="flex gap-3 snap-x no-scrollbar [touch-action:pan-y] pb-2">
                  {SLIDERS.map((s) => {
                    const on = tool === s.key, v = adjust[s.key];
                    return (
                      <button key={s.key} onClick={() => { haptics.select(); setTool(s.key); }} className="shrink-0 w-[74px] flex flex-col items-center gap-1.5 press">
                        <span className={`text-[12px] font-semibold ${on ? "text-white" : "text-white/55"}`}>{s.label}</span>
                        <span className={`relative w-[58px] h-[58px] rounded-full flex items-center justify-center border ${on ? "border-white bg-white/15" : "border-white/20 bg-white/[0.05]"}`}>
                          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={ADJ_ICON[s.key] || ADJ_ICON.brightness} /></svg>
                          {v !== 0 && <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-[var(--accent)] text-[11px] font-bold flex items-center justify-center tabular-nums">{v}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="px-2 pt-1">
                  <input type="range" min={curSlider.min} max={curSlider.max} step={1} value={adjust[curSlider.key]} onChange={(e) => { setFilter("Custom"); setAdjust((a) => ({ ...a, [curSlider.key]: Number(e.target.value) })); }} onDoubleClick={() => setAdjust((a) => ({ ...a, [curSlider.key]: 0 }))} className="w-full accent-white h-8" />
                </div>
              </div>
            )}
            {tab === "crop" && (
              <div className="space-y-2">
                <div className="flex gap-2 snap-x no-scrollbar [touch-action:pan-y] items-center">
                  {ASPECTS.map((a) => <button key={a.key} onClick={() => { haptics.select(); setAspectKey(a.key); setBox(fitBox(a.ratio === "orig" ? null : a.ratio, frameRatio)); }} className={chip(aspectKey === a.key)}>{a.label}</button>)}
                  <span className="w-px h-6 bg-white/20 shrink-0" />
                  <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 3) % 4); setBox(FULL_BOX); setAspectKey("free"); }} aria-label="Rotate left" className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12M3 10l4-4M3 10l4 4" /></svg></button>
                  <button onClick={() => { haptics.tap(); setQuarter((q) => (q + 1) % 4); setBox(FULL_BOX); setAspectKey("free"); }} aria-label="Rotate right" className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press shrink-0"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ transform: "scaleX(-1)" }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a6 6 0 010 12M3 10l4-4M3 10l4 4" /></svg></button>
                  <button onClick={() => { haptics.tap(); setFlip((f) => !f); }} aria-label="Flip" className={`h-9 px-3 rounded-full text-[13px] font-semibold flex items-center justify-center press shrink-0 ${flip ? "bg-white text-black" : "bg-white/12"}`}>Flip</button>
                </div>
                {slider("Straighten", angle, -20, 20, setAngle, 0.5)}
                {slider("Zoom", zoom, 1, 4, setZoom, 0.05)}
                <p className="text-[11px] text-white/50">Drag the corners or edges to crop. Pinch with two fingers to zoom the photo.</p>
              </div>
            )}
            {tab === "draw" && <DrawPanel kind={drawKind} setKind={setDrawKind} emoji={drawEmoji} setEmoji={setDrawEmoji} color={penColor} setColor={setPenColor} pen={pen} setPen={setPen} />}
            {tab === "text" && <p className="text-center text-[12px] text-white/60 py-2">Tap a word on the photo to edit it, or tap Text again to add one.</p>}
          </div>
        )}

        {footer && <div className="px-3 pb-1.5 flex items-center gap-2">{footer}</div>}

        {/* Tool strip: compact tiles with the icon and label together */}
        <div className="flex items-center justify-center gap-2 px-3 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
          {tools.map((t) => {
            const on = t.k === tab;
            const locked = modeDirty && t.k !== tab;
            return (
              <button key={t.k} disabled={!source || locked} onClick={() => { if (t.k === "text") { openMode("text"); openText(null); } else openMode(t.k); }} className={`w-[62px] h-[52px] rounded-2xl flex flex-col items-center justify-center gap-0.5 press disabled:opacity-25 ${on ? "bg-white/90 text-black" : `bg-white/[0.08] text-white ${tab ? "opacity-55" : ""}`} backdrop-blur-xl border border-white/20`}>
                <svg className="w-[19px] h-[19px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={t.d} /></svg>
                <span className="text-[10.5px] font-bold">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Opened by the Text button inside the tap so the keyboard can appear on iPhone, then the text page takes the focus */}
      <input ref={kbRef} aria-hidden tabIndex={-1} readOnly={false} className="fixed left-0 top-0 w-px h-px opacity-0 pointer-events-none" style={{ fontSize: 16 }} />
      {composer && (
        <TextComposer
          initial={editing}
          onCancel={() => { setComposer(null); setTab(null); setModeStart(null); }}
          onDone={(v) => {
            if (composer.id != null) setTexts((all) => all.map((t) => (t.id === composer.id ? { ...t, ...v, scale: 1 } : t)));
            else setTexts((all) => [...all, { id: nextId.current++, x: 0.5, y: 0.5, rot: 0, scale: 1, ...v }]);
            setComposer(null);
            setTab(null);
            setModeStart(null);
          }}
        />
      )}
    </div>,
    document.body
  );
}

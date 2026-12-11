"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { fmtTime } from "@/components/media/SeekBar";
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
  /** The video to edit. A File (from the device) or a Blob (from the camera). */
  file: Blob;
  fileName?: string;
  onDone: (file: File) => void;
  onCancel: () => void;
  /** Opened from the chat: shows the HD chip. HD saves up to 1920 px at a higher bitrate (the 30 MB upload limit still applies). */
  hd?: boolean;
  onHd?: (v: boolean) => void;
  /** The Done pill reads this instead (the camera flow says Send) */
  doneLabel?: string;
  /** Extra row above the tools, e.g. Retake and the view-once picker in the camera flow */
  footer?: ReactNode;
}

type Tool = "trim" | "speed" | "sound" | "crop" | "text" | "draw";
const SPEEDS = [0.5, 1, 1.5, 2];
const ASPECTS: { key: string; label: string; ratio: number | null | "orig" }[] = [
  { key: "free", label: "Free", ratio: null },
  { key: "orig", label: "Original", ratio: "orig" },
  { key: "1:1", label: "1:1", ratio: 1 },
  { key: "4:5", label: "4:5", ratio: 0.8 },
  { key: "9:16", label: "9:16", ratio: 9 / 16 },
  { key: "16:9", label: "16:9", ratio: 16 / 9 },
];
const MAX_SIDE = 1080;
const MAX_SIDE_HD = 1920;

const pickMime = () => {
  const list = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return typeof MediaRecorder === "undefined" ? "" : list.find((m) => MediaRecorder.isTypeSupported(m)) || "";
};

/**
 * Video editor for posts and chat, laid out like the photo editor: trim with a thumbnail timeline, speed, sound off, crop to a shape,
 * words you type on the video and drawing.
 * Saving plays the chosen part once into a new file in the browser (no upload to a server), so it takes about as long as the clip.
 * A video that was not changed is passed on as it is, with no re-encoding.
 */
export default function VideoEditor({ file, fileName = "video", onDone, onCancel, hd, onHd, doneLabel = "Done", footer }: Props) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const video = useRef<HTMLVideoElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const audioGraph = useRef<{ ctx: AudioContext; node: MediaElementAudioSourceNode; dest: MediaStreamAudioDestinationNode } | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [mute, setMute] = useState(false);
  const [aspectKey, setAspectKey] = useState("free");
  const [box, setBox] = useState<CropBox>(FULL_BOX);
  const [frameRatio, setFrameRatio] = useState(9 / 16);
  const stageRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  // The edit snapshot taken when a tool was opened; another tool only opens once this one has been applied
  const [modeStart, setModeStart] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const frameRef = useRef<HTMLDivElement>(null);
  const kbRef = useRef<HTMLInputElement>(null);
  // Composer for text editing: which text item is being edited
  const [composer, setComposer] = useState<{ id: number | null } | null>(null);

  // Markup state: words and drawing live on the picture frame
  const markupEditor = useMarkupEditor();
  const { texts, setTexts, strokes, setStrokes, penColor, setPenColor, pen, setPen, drawKind, setDrawKind, drawEmoji, setDrawEmoji, nextId, markupRef, snapshot: markupSnapshot, history: markupHistory } = markupEditor;

  const range = useRef({ start: 0, end: 0 });
  range.current = { start, end };

  // One undo and redo for everything: trim, speed, sound, crop, words and drawing
  const snap = useMemo(() => ({ start, end, speed, mute, aspectKey, box, texts, strokes }), [start, end, speed, mute, aspectKey, box, texts, strokes]);
  const history = useEditHistory(snap, (v) => {
    setStart(v.start); setEnd(v.end); setSpeed(v.speed); setMute(v.mute); setAspectKey(v.aspectKey); setBox(v.box); setTexts(v.texts); setStrokes(v.strokes);
    range.current = { start: v.start, end: v.end };
  });

  // Reading the clip's length sets the trim range; that is the starting point, not something to undo
  useEffect(() => { if (duration) history.clear(); }, [duration]); // eslint-disable-line react-hooks/exhaustive-deps

  const canExport = typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!pickMime();
  const changed = start > 0.05 || (duration > 0 && end < duration - 0.05) || speed !== 1 || mute || !isFullBox(box) || texts.length > 0 || strokes.length > 0;
  const modeDirty = useMemo(() => modeStart != null && JSON.stringify(snap) !== modeStart, [modeStart, snap]);
  const openTool = (k: Tool) => {
    if (tool === k && modeStart != null) { haptics.select(); return; }
    if (tool && modeStart && JSON.stringify(snap) !== modeStart) { haptics.warning(); return; }
    setModeStart(JSON.stringify(snap));
    setTool(k);
    haptics.select();
  };
  const applyTool = () => {
    haptics.success();
    setModeStart(null);
    setTool(null);
    setComposer(null);
  };
  const closeEditor = async () => {
    if (changed && !(await confirmAsk({ title: "Discard your changes?", confirmLabel: "Discard", danger: true }))) return;
    haptics.tap();
    onCancel();
  };
  const resetVideo = () => {
    haptics.tap();
    setStart(0); setEnd(duration); setSpeed(1); setMute(false); setAspectKey("free"); setBox(FULL_BOX); setTexts([]); setStrokes([]); nextId.current = 1;
    history.clear(); markupHistory.clear();
    if (video.current) video.current.currentTime = 0;
  };

  // ----- Metadata and the thumbnail strip -----
  const onMeta = () => {
    const v = video.current;
    if (!v) return;
    const d = isFinite(v.duration) ? v.duration : 0;
    setDuration(d); setEnd(d); range.current = { start: 0, end: d };
    if (v.videoWidth && v.videoHeight) setFrameRatio(v.videoWidth / v.videoHeight);
  };
  useEffect(() => {
    if (!duration) return;
    let dead = false;
    (async () => {
      const probe = document.createElement("video");
      probe.src = url; probe.muted = true; probe.playsInline = true; probe.preload = "auto";
      await new Promise<void>((r) => { probe.onloadeddata = () => r(); probe.onerror = () => r(); setTimeout(r, 4000); });
      const c = document.createElement("canvas");
      const h = 96, w = Math.round(h * ((probe.videoWidth || 9) / (probe.videoHeight || 16)));
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      const out: string[] = [];
      const N = 10;
      for (let i = 0; i < N && !dead; i++) {
        try {
          probe.currentTime = Math.min(duration - 0.05, (duration * (i + 0.5)) / N);
          await new Promise<void>((r) => { probe.onseeked = () => r(); setTimeout(r, 1500); });
          ctx?.drawImage(probe, 0, 0, w, h);
          out.push(c.toDataURL("image/jpeg", 0.6));
        } catch { /* skip a frame */ }
      }
      if (!dead) setThumbs(out);
    })();
    return () => { dead = true; };
  }, [duration, url]);

  // ----- Playback loops inside the chosen part; the playhead is drawn every frame -----
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = video.current;
      if (v && duration) {
        const { start: s, end: e } = range.current;
        if (progress === null && !v.paused && (v.currentTime >= e - 0.03 || v.currentTime < s - 0.3)) v.currentTime = s;
        if (playhead.current) playhead.current.style.left = `${(v.currentTime / duration) * 100}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, progress]);
  useEffect(() => { if (video.current) { video.current.playbackRate = speed; video.current.muted = mute; } }, [speed, mute]);

  const toggle = () => {
    const v = video.current;
    if (!v || progress !== null) return;
    haptics.tap();
    if (v.paused) { if (v.currentTime >= end - 0.05 || v.currentTime < start) v.currentTime = start; v.play().catch(() => {}); } else v.pause();
  };

  // ----- Dragging the two trim handles -----
  const drag = (which: "start" | "end") => (e: React.PointerEvent) => {
    e.stopPropagation();
    const el = track.current;
    if (!el || !duration) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    video.current?.pause();
    haptics.tap();
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const t = Math.min(duration, Math.max(0, ((ev.clientX - r.left) / r.width) * duration));
      const MIN = Math.min(1, duration);
      if (which === "start") { const n = Math.min(t, range.current.end - MIN); setStart(Math.max(0, n)); if (video.current) video.current.currentTime = Math.max(0, n); }
      else { const n = Math.max(t, range.current.start + MIN); setEnd(Math.min(duration, n)); if (video.current) video.current.currentTime = Math.max(0, Math.min(duration, n) - 0.05); }
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); haptics.select(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Two fingers on the video in crop mode: spread to zoom in (a tighter crop), pinch to zoom back out
  const boxLive = useRef(box);
  boxLive.current = box;
  useEffect(() => {
    const el = stageRef.current;
    if (!el || tool !== "crop") return;
    let d0 = 0, b0: CropBox = FULL_BOX, on = false;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
    const start2 = (e: TouchEvent) => { if (e.touches.length !== 2) return; on = true; d0 = dist(e.touches); b0 = boxLive.current; e.preventDefault(); };
    const move = (e: TouchEvent) => {
      if (!on || e.touches.length < 2) return;
      e.preventDefault();
      const k = Math.max(0.12 / Math.min(b0.w, b0.h), Math.min(1 / Math.max(b0.w, b0.h), d0 / dist(e.touches)));
      const w = b0.w * k, h = b0.h * k;
      const cx = b0.x + b0.w / 2, cy = b0.y + b0.h / 2;
      setBox({ x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - h, Math.max(0, cy - h / 2)), w, h });
    };
    const end2 = (e: TouchEvent) => { if (e.touches.length < 2) on = false; };
    el.addEventListener("touchstart", start2, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end2);
    el.addEventListener("touchcancel", end2);
    return () => { el.removeEventListener("touchstart", start2); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end2); el.removeEventListener("touchcancel", end2); };
  }, [tool]);

  // ----- Saving: play the chosen part once into a recorder -----
  const save = async () => {
    const v = video.current;
    if (!v || progress !== null) return;
    if (!changed) { haptics.success(); onDone(new File([file], fileName.replace(/\.[^.]+$/, "") + (file.type.includes("webm") ? ".webm" : ".mp4"), { type: file.type || "video/mp4" })); return; }
    if (!canExport) { setError("This browser cannot save edits. The original video will be used."); return; }
    setError(""); setProgress(0); v.pause();
    try {
      const mime = pickMime();
      const vw = v.videoWidth || 720, vh = v.videoHeight || 1280;
      // The whole frame is drawn first (so words and drawing line up), then the crop border cuts it down
      const k = Math.min(1, (hd ? MAX_SIDE_HD : MAX_SIDE) / Math.max(vw, vh));
      const FW = Math.max(2, Math.round(vw * k)), FH = Math.max(2, Math.round(vh * k));
      const W = Math.max(2, Math.round((box.w * FW) / 2) * 2), H = Math.max(2, Math.round((box.h * FH) / 2) * 2);
      const full = document.createElement("canvas");
      full.width = FW; full.height = FH;
      const fctx = full.getContext("2d")!;
      const canvas = document.createElement("canvas");
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      const stream = (canvas as any).captureStream(30) as MediaStream;
      if (!mute) {
        try {
          if (!audioGraph.current) {
            const AC = window.AudioContext || (window as any).webkitAudioContext;
            const ctxA = new AC();
            audioGraph.current = { ctx: ctxA, node: ctxA.createMediaElementSource(v), dest: ctxA.createMediaStreamDestination() };
          }
          const g = audioGraph.current;
          await g.ctx.resume().catch(() => {});
          g.node.disconnect(); g.node.connect(g.dest);
          g.dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        } catch { /* no sound track: the clip is saved silent */ }
      }
      v.muted = false;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: hd ? 6_000_000 : 3_500_000 });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const finished = new Promise<void>((res) => { rec.onstop = () => res(); });
      v.currentTime = start;
      await new Promise<void>((r) => { const h = () => { v.removeEventListener("seeked", h); r(); }; v.addEventListener("seeked", h); setTimeout(r, 1200); });
      v.playbackRate = speed;
      rec.start(250);
      await v.play();
      await new Promise<void>((resolve) => {
        const draw = () => {
          const t = v.currentTime;
          fctx.fillStyle = "#000"; fctx.fillRect(0, 0, FW, FH);
          fctx.drawImage(v, 0, 0, FW, FH);
          drawStrokes(fctx, markupRef.current.strokes, FW, FH);
          drawTexts(fctx, markupRef.current.texts, FW, FH);
          ctx.drawImage(full, box.x * FW, box.y * FH, box.w * FW, box.h * FH, 0, 0, W, H);
          setProgress(Math.min(1, (t - start) / Math.max(0.1, end - start)));
          if (t >= end - 0.03 || v.ended || v.paused) return resolve();
          requestAnimationFrame(draw);
        };
        draw();
      });
      v.pause();
      rec.stop();
      await finished;
      const type = mime.split(";")[0] || "video/webm";
      const out = new Blob(chunks, { type });
      if (!out.size) throw new Error("empty");
      haptics.success();
      onDone(new File([out], fileName.replace(/\.[^.]+$/, "") + (type.includes("mp4") ? ".mp4" : ".webm"), { type }));
    } catch (err) {
      console.error(err);
      setProgress(null);
      setError("Could not save the edit. Try a shorter clip, or post the original.");
    }
  };

  const chip = (on: boolean) => `h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 press transition-colors ${on ? "bg-white/90 text-black" : "bg-white/10 text-white backdrop-blur-xl border border-white/15"}`;
  const openText = (id: number | null = null) => {
    video.current?.pause();
    kbRef.current?.focus();
    setComposer({ id });
  };
  const editing = composer?.id != null ? texts.find((t) => t.id === composer.id) ?? null : null;
  const length = (end - start) / speed;
  const pctS = duration ? (start / duration) * 100 : 0;
  const pctE = duration ? (end / duration) * 100 : 100;

  const tiles: { k: Tool; label: string; d: string }[] = [
    { k: "trim", label: "Trim", d: EDIT_ICON.trim },
    { k: "speed", label: "Speed", d: EDIT_ICON.speed },
    { k: "sound", label: mute ? "Muted" : "Sound", d: mute ? EDIT_ICON.soundOff : EDIT_ICON.soundOn },
    { k: "crop", label: "Crop", d: EDIT_ICON.crop },
    { k: "text", label: "Text", d: EDIT_ICON.text },
    { k: "draw", label: "Draw", d: EDIT_ICON.draw },
  ];
  const busy = progress !== null;

  return createPortal(
    <div className="fixed inset-0 z-[620] bg-[#000017] text-white flex flex-col select-none anim-fade" role="dialog" aria-modal="true" aria-label="Edit video">
      {/* Top: close on the left. In any tool the round tick applies it; the Done pill saves the video. */}
      {(() => {
        const inTool = tool != null;
        const toolTitle = tool === "crop" ? "Crop" : tool === "draw" ? "Draw" : tool === "text" ? "Text" : tool === "trim" ? "Trim" : tool === "speed" ? "Speed" : "Sound";
        return (
          <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <button onClick={closeEditor} disabled={busy} aria-label="Cancel" className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center press disabled:opacity-40 shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              {onHd && <HdChip on={!!hd} onChange={onHd} compact />}
            </div>
            <div className="flex items-center justify-center min-w-0">
              {inTool ? (
                <p className="min-w-0 truncate text-[15px] font-bold">{toolTitle}</p>
              ) : changed && !busy ? (
                <button onClick={resetVideo} aria-label="Reset all edits" className="h-9 px-2.5 min-[360px]:px-3.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/15 text-[13px] font-semibold press shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={EDIT_ICON.reset} /></svg>
                  <span className="hidden min-[360px]:inline">Reset</span>
                </button>
              ) : (
                <p className="min-w-0 truncate text-[15px] font-bold">Edit video</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <UndoRedo undo={history.undo} redo={history.redo} canUndo={history.canUndo} canRedo={history.canRedo} disabled={busy} />
              {inTool
                ? <ApplyTool onClick={applyTool} label="Apply" />
                : <DonePill onClick={save} disabled={busy || !duration} busyText={busy ? `${Math.round((progress || 0) * 100)}%` : undefined} label={doneLabel} />}
            </div>
          </div>
        );
      })()}

      {/* The video, as large as it can be, with words and drawing on top */}
      <div ref={stageRef} className="relative flex-1 min-h-0 flex items-center justify-center px-2" onClick={toggle}>
        <div ref={frameRef} className="relative max-w-full max-h-full overflow-hidden rounded-[28px] bg-black" style={{ maxHeight: "100%" }}>
          <video ref={video} src={url} playsInline loop={false} preload="auto" onLoadedMetadata={onMeta} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="max-h-full max-w-full block" />
          {!playing && !busy && <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="w-16 h-16 rounded-full bg-black/45 backdrop-blur-xl border border-white/20 flex items-center justify-center"><svg className="w-8 h-8 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span>}
          {mute && <span className="absolute top-2 right-2 h-7 px-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-[11px] font-bold flex items-center">Sound off</span>}
        </div>
        <MarkupLayer target={frameRef} texts={texts} setTexts={setTexts} strokes={strokes} setStrokes={setStrokes}
          mode={busy ? "off" : tool === "draw" ? "draw" : tool === "text" ? "text" : "off"} color={penColor} kind={drawKind} emoji={drawEmoji} brush={pen} hideId={composer?.id ?? null}
          onEdit={(id) => { openTool("text"); openText(id); }} onBackgroundTap={toggle} />
        <CropFrame target={frameRef} box={box} setBox={setBox} ratio={(() => { const a = ASPECTS.find((x) => x.key === aspectKey); return !a || a.ratio === null ? null : a.ratio === "orig" ? frameRatio : a.ratio; })()} active={tool === "crop" && !busy} />
        {busy && <div className="absolute inset-x-6 bottom-3 h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white" style={{ width: `${(progress || 0) * 100}%` }} /></div>}
      </div>
      {error && <p className="text-center text-sm text-red-400 px-4 pb-1">{error}</p>}

      {/* Options for the chosen tool: a glass sheet above the tool strip */}
      <div className="shrink-0 w-full md:max-w-[620px] md:mx-auto">
        {tool && (
        <div className="mx-2 mb-2 rounded-[28px] bg-white/[0.08] backdrop-blur-2xl border border-white/10 px-3 pt-3 pb-3 anim-pop min-h-[78px] flex flex-col justify-center">
          {tool === "trim" && (
            <div>
              <div className="flex items-center justify-between text-[12px] tabular-nums text-white/70 mb-2 px-1">
                <span>{fmtTime(start)}</span><span className="font-bold text-white">{fmtTime(length)}{speed !== 1 ? ` at ${speed}x` : ""}</span><span>{fmtTime(end)}</span>
              </div>
              {/* Trim bar in the system style: a glass rail of frames, the kept part framed in white, rounded handles with arrows */}
              <div className="px-[16px]">
                <div ref={track} className="relative h-[56px] select-none touch-none">
                  <div className="absolute inset-0 flex rounded-[14px] overflow-hidden bg-white/10 border border-white/10">
                    {thumbs.length ? thumbs.map((t, i) => <img key={i} src={t} alt="" draggable={false} className="h-full flex-1 min-w-0 object-cover" />) : <div className="skeleton w-full h-full" />}
                  </div>
                  <div className="absolute inset-y-0 left-0 bg-black/60 rounded-l-[14px] pointer-events-none" style={{ width: `${pctS}%` }} />
                  <div className="absolute inset-y-0 right-0 bg-black/60 rounded-r-[14px] pointer-events-none" style={{ width: `${100 - pctE}%` }} />
                  <div className="absolute inset-y-[-2px] border-y-[3px] border-white pointer-events-none" style={{ left: `${pctS}%`, right: `${100 - pctE}%` }} />
                  <div ref={playhead} className="absolute inset-y-[-4px] w-[3px] -ml-[1.5px] rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,.6)] pointer-events-none" style={{ left: "0%" }} />
                  <div onPointerDown={drag("start")} role="slider" aria-label="Trim start" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(start)} className="absolute inset-y-[-2px] w-[32px] -translate-x-full flex items-center justify-end cursor-ew-resize touch-none" style={{ left: `${pctS}%` }}>
                    <span className="h-full w-[18px] rounded-l-[12px] bg-white text-black flex items-center justify-center shadow"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 5l-7 7 7 7" /></svg></span>
                  </div>
                  <div onPointerDown={drag("end")} role="slider" aria-label="Trim end" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(end)} className="absolute inset-y-[-2px] w-[32px] flex items-center justify-start cursor-ew-resize touch-none" style={{ left: `${pctE}%` }}>
                    <span className="h-full w-[18px] rounded-r-[12px] bg-white text-black flex items-center justify-center shadow"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" /></svg></span>
                  </div>
                </div>
              </div>
            </div>
          )}
          {tool === "speed" && <div className="flex gap-2 justify-center">{SPEEDS.map((s) => <button key={s} onClick={() => { haptics.select(); setSpeed(s); }} className={chip(speed === s)}>{s}x</button>)}</div>}
          {tool === "sound" && <div className="flex gap-2 justify-center"><button onClick={() => { haptics.select(); setMute(false); }} className={chip(!mute)}>Sound on</button><button onClick={() => { haptics.select(); setMute(true); }} className={chip(mute)}>Mute</button></div>}
          {tool === "crop" && (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto no-scrollbar">{ASPECTS.map((a) => <button key={a.key} onClick={() => { haptics.select(); setAspectKey(a.key); setBox(fitBox(a.ratio === "orig" ? null : a.ratio, frameRatio)); }} className={chip(aspectKey === a.key)}>{a.label}</button>)}</div>
              <p className="text-[11px] text-white/50">Drag the corners or edges to crop. Spread two fingers to zoom in.</p>
            </div>
          )}
          {tool === "draw" && <DrawPanel kind={drawKind} setKind={setDrawKind} emoji={drawEmoji} setEmoji={setDrawEmoji} color={penColor} setColor={setPenColor} pen={pen} setPen={setPen} />}
          {tool === "text" && <p className="text-center text-[12px] text-white/60 py-2">Tap a word on the video to edit it, or tap Text again to add one.</p>}
        </div>
        )}

        {footer && <div className="px-3 pb-1.5 flex items-center gap-2">{footer}</div>}

        {/* Tool strip: compact tiles with the icon and label together */}
        <div className="flex items-center justify-center gap-1.5 px-2 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
          {tiles.map((t) => {
            const on = t.k === tool;
            const locked = modeDirty && t.k !== tool;
            return (
              <button key={t.k} disabled={busy || !duration || locked} onClick={() => { if (t.k === "text") { openTool("text"); openText(null); } else openTool(t.k); }} className={`flex-1 max-w-[62px] h-[52px] rounded-2xl flex flex-col items-center justify-center gap-0.5 press disabled:opacity-25 ${on ? "bg-white/90 text-black" : `bg-white/[0.08] text-white ${tool ? "opacity-55" : ""}`} backdrop-blur-xl border border-white/20`}>
                <svg className="w-[19px] h-[19px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={t.d} /></svg>
                <span className="text-[10.5px] font-bold">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Opened by the Text button inside the tap so the keyboard can appear on iPhone, then the text page takes the focus */}
      <input ref={kbRef} aria-hidden tabIndex={-1} className="fixed left-0 top-0 w-px h-px opacity-0 pointer-events-none" style={{ fontSize: 16 }} />
      {composer && (
        <TextComposer
          initial={editing}
          onCancel={() => { setComposer(null); setTool(null); setModeStart(null); }}
          onDone={(v) => {
            if (composer.id != null) setTexts((all) => all.map((t) => (t.id === composer.id ? { ...t, ...v, scale: 1 } : t)));
            else setTexts((all) => [...all, { id: nextId.current++, x: 0.5, y: 0.5, rot: 0, scale: 1, ...v }]);
            setComposer(null);
            setTool(null);
            setModeStart(null);
          }}
        />
      )}
    </div>,
    document.body
  );
}

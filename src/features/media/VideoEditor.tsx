"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { fmtTime } from "@/components/media/SeekBar";

interface Props {
  /** The video to edit. A File (from the device) or a Blob (from the camera). */
  file: Blob;
  fileName?: string;
  onDone: (file: File) => void;
  onCancel: () => void;
}

type Tool = "trim" | "speed" | "sound" | "crop";
const SPEEDS = [0.5, 1, 1.5, 2];
const ASPECTS: { label: string; ratio: number | null }[] = [
  { label: "Original", ratio: null },
  { label: "1:1", ratio: 1 },
  { label: "4:5", ratio: 0.8 },
  { label: "9:16", ratio: 9 / 16 },
  { label: "16:9", ratio: 16 / 9 },
];
const MAX_SIDE = 1080;

const pickMime = () => {
  const list = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return typeof MediaRecorder === "undefined" ? "" : list.find((m) => MediaRecorder.isTypeSupported(m)) || "";
};

/**
 * Video editor for posts and chat: trim with a thumbnail timeline, speed, sound off, and crop to a shape.
 * Saving plays the chosen part once into a new file in the browser (no upload to a server), so it takes about as long as the clip.
 * A video that was not changed is passed on as it is, with no re-encoding.
 */
export default function VideoEditor({ file, fileName = "video", onDone, onCancel }: Props) {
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
  const [aspect, setAspect] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>("trim");
  const [playing, setPlaying] = useState(false);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const range = useRef({ start: 0, end: 0 });
  range.current = { start, end };

  const canExport = typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!pickMime();
  const changed = start > 0.05 || (duration > 0 && end < duration - 0.05) || speed !== 1 || mute || aspect !== null;

  // ----- Metadata and the thumbnail strip -----
  const onMeta = () => {
    const v = video.current;
    if (!v) return;
    const d = isFinite(v.duration) ? v.duration : 0;
    setDuration(d); setEnd(d); range.current = { start: 0, end: d };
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
    if (!v) return;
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
      const ratio = aspect ?? vw / vh;
      let W = ratio >= 1 ? MAX_SIDE : Math.round(MAX_SIDE * ratio), H = ratio >= 1 ? Math.round(MAX_SIDE / ratio) : MAX_SIDE;
      const cap = Math.min(1, Math.max(vw, vh) / MAX_SIDE);
      W = Math.max(2, Math.round((W * cap) / 2) * 2); H = Math.max(2, Math.round((H * cap) / 2) * 2);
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
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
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
          const scale = Math.max(W / vw, H / vh);
          const dw = vw * scale, dh = vh * scale;
          ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
          ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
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

  const chip = (on: boolean) => `h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 press transition-colors ${on ? "bg-white text-black" : "bg-white/12 text-white"}`;
  const length = (end - start) / speed;
  const pctS = duration ? (start / duration) * 100 : 0;
  const pctE = duration ? (end / duration) * 100 : 100;

  return createPortal(
    <div className="fixed inset-0 z-[620] bg-[#000017] text-white flex flex-col select-none anim-fade" role="dialog" aria-modal="true" aria-label="Edit video">
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between">
        <button onClick={() => { haptics.tap(); onCancel(); }} disabled={progress !== null} aria-label="Cancel" className="w-11 h-11 rounded-full bg-white/12 flex items-center justify-center press disabled:opacity-40"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg></button>
        <p className="text-[17px] font-extrabold">{tool === "trim" ? "Trim" : "Edit video"}</p>
        <button onClick={save} disabled={progress !== null || !duration} className="h-11 px-6 rounded-full bg-white text-black text-[15px] font-extrabold disabled:opacity-50 press">{progress !== null ? `${Math.round(progress * 100)}%` : "Next"}</button>
      </div>

      {/* Preview */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-3 relative" onClick={toggle}>
        <div className="relative max-w-full max-h-full overflow-hidden rounded-2xl shadow-2xl bg-black" style={aspect ? { aspectRatio: String(aspect), height: "100%", maxWidth: "100%" } : { maxHeight: "100%" }}>
          <video ref={video} src={url} playsInline loop={false} preload="auto" onLoadedMetadata={onMeta} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className={`${aspect ? "w-full h-full object-cover" : "max-h-full max-w-full"}`} style={aspect ? undefined : { maxHeight: "calc(100dvh - 330px)" }} />
          {!playing && progress === null && <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="w-16 h-16 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-8 h-8 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span>}
          {mute && <span className="absolute top-2 right-2 h-7 px-2.5 rounded-full bg-black/60 text-[11px] font-bold flex items-center">Sound off</span>}
        </div>
        {progress !== null && (
          <div className="absolute inset-x-6 bottom-3 h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white" style={{ width: `${progress * 100}%` }} /></div>
        )}
      </div>

      {/* Timeline */}
      <div className="shrink-0 px-5 pt-3">
        <div className="flex items-center justify-between text-[12px] tabular-nums text-white/70 mb-1.5">
          <span>{fmtTime(start)}</span><span className="font-bold text-white">{fmtTime(length)}{speed !== 1 ? ` at ${speed}x` : ""}</span><span>{fmtTime(end)}</span>
        </div>
        <div className="rounded-[20px] bg-white p-1.5"><div ref={track} className="relative h-14 rounded-xl select-none touch-none">
          <div className="absolute inset-0 flex rounded-xl overflow-hidden bg-white/10">
            {thumbs.length ? thumbs.map((t, i) => <img key={i} src={t} alt="" draggable={false} className="h-full flex-1 min-w-0 object-cover" />) : <div className="skeleton w-full h-full" />}
          </div>
          <div className="absolute inset-y-0 left-0 bg-black/65 rounded-l-xl pointer-events-none" style={{ width: `${pctS}%` }} />
          <div className="absolute inset-y-0 right-0 bg-black/65 rounded-r-xl pointer-events-none" style={{ width: `${100 - pctE}%` }} />
          <div className="absolute inset-y-0 border-y-[3px] border-white pointer-events-none" style={{ left: `${pctS}%`, right: `${100 - pctE}%` }} />
          <div ref={playhead} className="absolute inset-y-0 w-[2px] bg-white/90 pointer-events-none" style={{ left: "0%" }} />
          <div onPointerDown={drag("start")} role="slider" aria-label="Trim start" className="absolute inset-y-[-4px] w-[22px] -ml-[11px] flex items-center justify-center cursor-ew-resize" style={{ left: `${pctS}%` }}><span className="w-[10px] h-full rounded-md bg-white flex items-center justify-center"><span className="w-[2px] h-5 rounded bg-black/40" /></span></div>
          <div onPointerDown={drag("end")} role="slider" aria-label="Trim end" className="absolute inset-y-[-4px] w-[22px] -ml-[11px] flex items-center justify-center cursor-ew-resize" style={{ left: `${pctE}%` }}><span className="w-[10px] h-full rounded-md bg-white flex items-center justify-center"><span className="w-[2px] h-5 rounded bg-black/40" /></span></div>
        </div></div>
      </div>

      {/* Tools */}
      <div className="shrink-0 mt-3 glass border-t border-white/10 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ background: "rgba(0, 0, 23,.78)" }}>
        <div className="px-3 pt-3 min-h-[64px] flex items-center">
          {tool === "trim" && <p className="text-[13px] text-white/70 px-1">Drag the white handles to keep just the part you want. Tap the video to play it.</p>}
          {tool === "speed" && <div className="flex gap-2">{SPEEDS.map((s) => <button key={s} onClick={() => { haptics.select(); setSpeed(s); }} className={chip(speed === s)}>{s}x</button>)}</div>}
          {tool === "sound" && <div className="flex gap-2"><button onClick={() => { haptics.select(); setMute(false); }} className={chip(!mute)}>Sound on</button><button onClick={() => { haptics.select(); setMute(true); }} className={chip(mute)}>Sound off</button></div>}
          {tool === "crop" && <div className="flex gap-2 overflow-x-auto no-scrollbar">{ASPECTS.map((a) => <button key={a.label} onClick={() => { haptics.select(); setAspect(a.ratio); }} className={chip(aspect === a.ratio)}>{a.label}</button>)}</div>}
        </div>
        {error && <p className="px-4 pt-1 text-[13px] text-red-400">{error}</p>}
        <div className="mt-2 px-3 flex items-start justify-center gap-3">
          {([["trim", "Trim", "M6 6a3 3 0 100 6 3 3 0 000-6zM6 12a3 3 0 100 6 3 3 0 000-6zM8.6 8.1L20 18M8.6 15.9L20 6"], ["speed", "Speed", "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"], ["sound", "Sound", "M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"], ["crop", "Crop", "M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14"]] as [Tool, string, string][]).map(([k, label, d]) => (
            <button key={k} onClick={() => { haptics.select(); setTool(k); }} className="flex flex-col items-center gap-1.5 press">
              <span className={`w-[78px] h-[68px] rounded-2xl flex items-center justify-center ${tool === k ? "bg-white text-black" : "bg-white/10 text-white"}`}><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} /></svg></span>
              <span className={`text-[14px] font-bold ${tool === k ? "text-white" : "text-white/60"}`}>{label}</span>
            </button>
          ))}
          {changed && <button onClick={() => { haptics.tap(); setStart(0); setEnd(duration); setSpeed(1); setMute(false); setAspect(null); }} className="flex flex-col items-center gap-1.5 press"><span className="w-[78px] h-[68px] rounded-2xl bg-white/10 flex items-center justify-center text-[14px] font-bold">Reset</span><span className="text-[14px] font-bold text-transparent">.</span></button>}
        </div>
      </div>
    </div>,
    document.body
  );
}

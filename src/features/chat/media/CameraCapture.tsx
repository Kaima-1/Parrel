"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatDuration } from "@/features/chat/media/types";
import { haptic } from "@/lib/haptics";

interface Props {
  onCaptured: (result: { blob: Blob; kind: "image" | "video" }) => void;
  onClose: () => void;
}

const MAX_VIDEO_SECONDS = 60;

// In app camera: photo or video, front or back camera
export default function CameraCapture({ onCaptured, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<any>(null);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [flash, setFlash] = useState(false);

  const stopStream = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };

  const start = useCallback(async () => {
    stopStream();
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) return setError("This browser cannot open the camera here.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: mode === "video",
      });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => {}); }
    } catch (err: any) {
      setError(err?.name === "NotAllowedError" ? "Camera access was blocked. Allow it in your browser settings and try again." : "Could not open the camera on this device.");
    }
  }, [facing, mode]);

  useEffect(() => { start(); return () => { stopStream(); clearInterval(timer.current); }; }, [start]);

  const takePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    haptic(15);
    setFlash(true); setTimeout(() => setFlash(false), 140);
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext("2d")!;
    if (facing === "user") { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) { stopStream(); onCaptured({ blob: b, kind: "image" }); } }, "image/jpeg", 0.92);
  };

  const startVideo = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks.current, { type: rec.mimeType || "video/webm" });
      stopStream();
      onCaptured({ blob, kind: "video" });
    };
    rec.start(250);
    recorder.current = rec;
    setRecording(true); setSeconds(0);
    haptic(20);
    const t0 = Date.now();
    timer.current = setInterval(() => {
      const s = Math.round((Date.now() - t0) / 1000);
      setSeconds(s);
      if (s >= MAX_VIDEO_SECONDS) stopVideo();
    }, 250);
  };
  const stopVideo = () => {
    clearInterval(timer.current);
    setRecording(false);
    haptic(12);
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  };

  const shutter = () => (mode === "photo" ? takePhoto() : recording ? stopVideo() : startVideo());

  return (
    <div className="fixed inset-0 z-[240] bg-black flex flex-col anim-fade">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/60 to-transparent">
        <button onClick={() => { stopStream(); onClose(); }} aria-label="Close camera" className="w-11 h-11 rounded-full bg-black/40 text-white flex items-center justify-center"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        {recording && <span className="px-3 py-1 rounded-full bg-red-500 text-white text-sm font-bold tabular-nums flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-white animate-pulse" />{formatDuration(seconds)}</span>}
        <button onClick={() => !recording && setFacing((f) => (f === "user" ? "environment" : "user"))} aria-label="Flip camera" disabled={recording} className="w-11 h-11 rounded-full bg-black/40 text-white flex items-center justify-center disabled:opacity-40"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg></button>
      </div>

      <div className="flex-1 min-h-0 relative bg-black">
        {error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center text-white">
            <p className="text-sm text-white/80 max-w-xs">{error}</p>
            <label className="px-5 py-3 rounded-full bg-white text-black font-semibold text-sm cursor-pointer">
              Take or choose a photo
              <input type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onCaptured({ blob: f, kind: f.type.startsWith("video/") ? "video" : "image" }); }} />
            </label>
          </div>
        ) : (
          <video ref={videoRef} playsInline muted autoPlay className={`w-full h-full object-cover ${facing === "user" ? "scale-x-[-1]" : ""}`} />
        )}
        {flash && <div className="absolute inset-0 bg-white/80 anim-fade" />}
      </div>

      <div className="shrink-0 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-black flex flex-col items-center gap-4">
        <div className="flex gap-6 text-sm font-bold">
          {(["photo", "video"] as const).map((m) => <button key={m} onClick={() => !recording && setMode(m)} className={`uppercase tracking-wider ${mode === m ? "text-white" : "text-white/40"}`}>{m}</button>)}
        </div>
        <button onClick={shutter} disabled={!!error} aria-label={mode === "photo" ? "Take photo" : recording ? "Stop recording" : "Start recording"} className="w-[76px] h-[76px] rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition disabled:opacity-30">
          {mode === "video" && recording ? <span className="w-7 h-7 rounded-md bg-red-500" /> : <span className={`w-[58px] h-[58px] rounded-full ${mode === "video" ? "bg-red-500" : "bg-white"}`} />}
        </button>
      </div>
    </div>
  );
}

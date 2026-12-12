"use client";

import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/features/chat/media/types";
import { haptic } from "@/lib/haptics";

interface Props {
  onSend: (blob: Blob, durationSeconds: number) => void;
  onCancel: () => void;
}

const MAX_SECONDS = 300;

// Voice note recorder: timer, live level bars, stop (round square), delete and send
export default function VoiceRecorder({ onSend, onCancel }: Props) {
  const [state, setState] = useState<"starting" | "recording" | "recorded" | "error">("starting");
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(24).fill(0.15));
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const raf = useRef<number>(0);
  const timer = useRef<any>(null);
  const started = useRef(0);
  const finished = useRef<{ blob: Blob; seconds: number } | null>(null);
  const sendAfterStop = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  const cleanup = () => {
    cancelAnimationFrame(raf.current);
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    ctx.current?.close().catch(() => {});
    audio.current?.pause();
  };

  const stop = () => {
    if (recorder.current && recorder.current.state !== "inactive") { haptic(10); recorder.current.stop(); }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        const mime = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/aac", "audio/webm;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m));
        // One speech channel at a clear bitrate: about four times smaller than the default and still easy to hear
        const bitrate = mime && mime.includes("opus") ? 32000 : 48000;
        const rec = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: bitrate } : { audioBitsPerSecond: bitrate });
        recorder.current = rec;
        rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
        rec.onstop = () => {
          const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
          const secs = Math.max(1, Math.round((Date.now() - started.current) / 1000));
          finished.current = { blob, seconds: secs };
          cleanup();
          if (sendAfterStop.current) onSend(blob, secs);
          else setState("recorded");
        };

        // Live level bars
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ac = new AudioCtx();
        ctx.current = ac;
        const analyser = ac.createAnalyser();
        analyser.fftSize = 64;
        ac.createMediaStreamSource(s).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((n, v) => n + v, 0) / data.length / 255;
          setLevels((prev) => [...prev.slice(1), Math.max(0.12, Math.min(1, avg * 2.2))]);
          raf.current = requestAnimationFrame(tick);
        };
        tick();

        rec.start(250);
        started.current = Date.now();
        setState("recording");
        haptic(15);
        timer.current = setInterval(() => {
          const secs = Math.round((Date.now() - started.current) / 1000);
          setSeconds(secs);
          if (secs >= MAX_SECONDS) stop();
        }, 250);
      } catch (err: any) {
        setError(err?.name === "NotAllowedError" ? "Microphone access was blocked. Allow it in your browser settings." : "Could not start recording on this device.");
        setState("error");
      }
    })();
    return () => { cancelled = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendNow = () => {
    haptic(12);
    if (state === "recording") { sendAfterStop.current = true; stop(); return; }
    if (finished.current) onSend(finished.current.blob, finished.current.seconds);
  };

  const discard = () => {
    haptic([10, 40, 10]);
    sendAfterStop.current = false;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.onstop = null;
    cleanup();
    onCancel();
  };

  const togglePreview = () => {
    if (!finished.current) return;
    if (!audio.current) {
      audio.current = new Audio(URL.createObjectURL(finished.current.blob));
      audio.current.onended = () => setPlaying(false);
    }
    if (audio.current.paused) { audio.current.play().catch(() => {}); setPlaying(true); } else { audio.current.pause(); setPlaying(false); }
  };

  if (state === "error") {
    return (
      <div className="flex items-center gap-3 px-4 py-2 rounded-full border border-red-300 dark:border-red-900 text-sm text-red-500">
        <span className="flex-1">{error}</span>
        <button onClick={onCancel} className="font-semibold">Close</button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-full bg-gray-100 dark:bg-[#16146A] pl-1.5 pr-1.5 py-1.5 anim-pop">
      <button onClick={discard} aria-label="Delete recording" className="w-10 h-10 rounded-full flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 active:scale-90 transition">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
      </button>

      {state === "recording" ? (
        <>
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
          <span className="text-sm font-semibold tabular-nums w-11 shrink-0">{formatDuration(seconds)}</span>
          <div className="flex-1 min-w-0 flex items-center gap-[2px] h-8">
            {levels.map((l, i) => <span key={i} className="flex-1 rounded-full bg-gray-400 dark:bg-gray-500" style={{ height: `${Math.round(l * 100)}%`, minWidth: 2 }} />)}
          </div>
          {/* Stop: round square icon */}
          <button onClick={stop} aria-label="Stop recording" className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center active:scale-90 transition shrink-0"><span className="w-3.5 h-3.5 rounded-[4px] bg-white" /></button>
        </>
      ) : (
        <>
          <button onClick={togglePreview} aria-label={playing ? "Pause preview" : "Play preview"} className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center shrink-0">
            {playing ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          <div className="flex-1 min-w-0 flex items-center gap-[2px] h-8">
            {levels.map((l, i) => <span key={i} className="flex-1 rounded-full bg-blue-400/70" style={{ height: `${Math.round(l * 100)}%`, minWidth: 2 }} />)}
          </div>
          <span className="text-sm font-semibold tabular-nums shrink-0">{formatDuration(finished.current?.seconds || seconds)}</span>
        </>
      )}

      <button onClick={sendNow} aria-label="Send voice note" className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center active:scale-90 transition shrink-0">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
      </button>
    </div>
  );
}

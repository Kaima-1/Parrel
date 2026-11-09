"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDuration, waveformFor } from "@/features/chat/media/types";

interface Props {
  src: string;
  duration?: number;
  isMe?: boolean;
}

// Voice note player: play button, waveform that fills as it plays, time and speed
export default function AudioPlayer({ src, duration = 0, isMe = false }: Props) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(duration);
  const [speed, setSpeed] = useState(1);
  const bars = useMemo(() => waveformFor(src), [src]);

  useEffect(() => { if (ref.current) ref.current.playbackRate = speed; }, [speed]);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = ref.current;
    if (!a || !total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * total;
  };

  const progress = total ? time / total : 0;
  const accent = isMe ? "bg-white" : "bg-blue-500";
  const idle = isMe ? "bg-white/45" : "bg-gray-400/60 dark:bg-gray-500/60";

  return (
    <div className="flex items-center gap-2.5 w-[230px] md:w-[270px] max-w-full">
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setTime(0); }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setTotal(e.currentTarget.duration); }}
      />
      <button onClick={toggle} aria-label={playing ? "Pause voice note" : "Play voice note"} className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform ${isMe ? "bg-white/25" : "bg-blue-500 text-white"}`}>
        {playing ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
      </button>
      <div className="flex-1 min-w-0">
        <div onClick={seek} className="flex items-center gap-[2px] h-8 cursor-pointer">
          {bars.map((h, i) => <span key={i} className={`flex-1 rounded-full ${i / bars.length < progress ? accent : idle}`} style={{ height: `${Math.round(h * 100)}%`, minWidth: 2 }} />)}
        </div>
        <div className="flex items-center justify-between text-[11px] opacity-80 mt-0.5">
          <span className="tabular-nums">{formatDuration(playing || time > 0 ? time : total)}</span>
          <button onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))} className="font-bold px-1.5 rounded bg-black/10 dark:bg-white/10">{speed}x</button>
        </div>
      </div>
    </div>
  );
}

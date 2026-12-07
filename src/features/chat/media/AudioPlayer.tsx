"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDuration, waveformFor } from "@/features/chat/media/types";

interface Props {
  src: string;
  duration?: number;
  isMe?: boolean;
}

// All voice notes share ONE audio element. That gives three things at once:
// only one voice note can play, starting another sends the first back to the beginning,
// and the next voice note right below can start by itself (phones allow that because the same element keeps playing).
interface Player {
  src: string;
  root: HTMLElement | null;
  speed: number;
  setSpeed: (n: number) => void;
  show: (s: { playing?: boolean; time?: number; total?: number }) => void;
}

const players = new Set<Player>();
let shared: HTMLAudioElement | null = null;
let current: Player | null = null;
let seekTo: number | null = null;

// The voice note in the very next message, if that message is a voice note too
function nextBelow(p: Player): Player | null {
  const msg = p.root?.closest('[id^="msg-"]');
  const next = msg?.nextElementSibling;
  if (!next || !next.id.startsWith("msg-")) return null;
  const root = next.querySelector("[data-voice-note]");
  if (!root) return null;
  for (const q of players) if (q.root === root) return q;
  return null;
}

function audio(): HTMLAudioElement {
  if (shared) return shared;
  const a = new Audio();
  a.preload = "auto";
  a.addEventListener("play", () => { if (current) { a.playbackRate = current.speed; current.show({ playing: true }); } });
  a.addEventListener("pause", () => { if (current && !a.ended) current.show({ playing: false }); });
  a.addEventListener("timeupdate", () => current?.show({ time: a.currentTime }));
  a.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(a.duration)) current?.show({ total: a.duration });
    if (seekTo !== null) { a.currentTime = seekTo; seekTo = null; }
    if (current) a.playbackRate = current.speed;
  });
  a.addEventListener("ended", () => {
    const done = current;
    if (!done) return;
    done.show({ playing: false, time: 0 });
    current = null;
    const next = nextBelow(done);
    if (next) { next.speed = 1.5; next.setSpeed(1.5); start(next); }
  });
  shared = a;
  return a;
}

function start(p: Player, at?: number) {
  const a = audio();
  if (current && current !== p) current.show({ playing: false, time: 0 }); // the one that was playing starts from the beginning next time
  const same = current === p && a.src === new URL(p.src, location.href).href;
  current = p;
  if (!same) {
    a.pause();
    seekTo = at ?? null;
    a.src = p.src;
    a.playbackRate = p.speed;
    p.show({ time: at ?? 0 });
  } else if (at !== undefined) a.currentTime = at;
  a.playbackRate = p.speed;
  a.play().catch(() => { p.show({ playing: false }); });
}

// Voice note player: play button, waveform that fills as it plays, time and speed
const SPEEDS = [1, 1.5, 2];
export default function AudioPlayer({ src, duration = 0, isMe = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(duration);
  // Voice notes start a little faster than real time, the way people actually listen to them
  const [speed, setSpeedState] = useState(1.5);
  const [seeking, setSeeking] = useState(false);
  const dragTime = useRef(0);
  const wasPlaying = useRef(false);
  const parked = useRef<number | null>(null);
  const bars = useMemo(() => waveformFor(src), [src]);

  const me = useRef<Player>({ src, root: null, speed: 1.5, setSpeed: () => {}, show: () => {} });
  me.current.src = src;
  me.current.speed = speed;
  me.current.setSpeed = setSpeedState;
  me.current.show = (s) => {
    if (s.playing !== undefined) setPlaying(s.playing);
    if (s.time !== undefined) setTime(s.time);
    if (s.total !== undefined) setTotal(s.total);
  };

  useEffect(() => {
    const p = me.current;
    p.root = rootRef.current;
    players.add(p);
    return () => {
      players.delete(p);
      if (current === p && shared) { shared.pause(); current = null; }
    };
  }, []);

  // The fill follows the audio every frame, so the waveform glides instead of stepping four times a second
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (current === me.current && shared) setTime(shared.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = () => {
    const p = me.current;
    if (current === p && shared && !shared.paused) shared.pause();
    else {
      const at = current === p ? undefined : parked.current ?? undefined;
      parked.current = null;
      start(p, at);
    }
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] || 1;
    me.current.speed = next;
    setSpeedState(next);
    if (current === me.current && shared) shared.playbackRate = next;
  };

  // Drag anywhere on the waveform to seek: no knob to catch, and the fill follows the finger smoothly
  const atFromX = (clientX: number, el: HTMLElement) => {
    if (!total) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(total, ((clientX - rect.left) / rect.width) * total));
  };
  const previewSeek = (clientX: number, el: HTMLElement) => {
    const at = atFromX(clientX, el);
    dragTime.current = at;
    setTime(at);
  };
  const beginSeek = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!total) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = me.current;
    if (current === p && shared) {
      // Hold the sound still while the finger moves, then jump to where it was let go
      wasPlaying.current = !shared.paused;
      if (wasPlaying.current) shared.pause();
    } else {
      if (current && current !== p) { shared?.pause(); current.show({ playing: false, time: 0 }); current = null; }
      wasPlaying.current = false;
    }
    setSeeking(true);
    previewSeek(e.clientX, e.currentTarget);
  };
  const moveSeek = (e: React.PointerEvent<HTMLDivElement>) => { if (seeking) previewSeek(e.clientX, e.currentTarget); };
  const endSeek = () => {
    if (!seeking) return;
    setSeeking(false);
    if (wasPlaying.current) { wasPlaying.current = false; parked.current = null; start(me.current, dragTime.current); }
    else if (current === me.current && shared) shared.currentTime = dragTime.current;
    else parked.current = dragTime.current;
  };

  const progress = total ? Math.max(0, Math.min(1, time / total)) : 0;
  const accent = isMe ? "bg-white" : "bg-blue-500";
  const idle = isMe ? "bg-white/45" : "bg-gray-400/60 dark:bg-gray-500/60";

  return (
    <div ref={rootRef} data-voice-note className="flex items-center gap-2.5 w-[230px] md:w-[270px] max-w-full">
      <button onClick={toggle} aria-label={playing ? "Pause voice note" : "Play voice note"} className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform ${isMe ? "bg-white/25" : "bg-blue-500 text-white"}`}>
        {playing ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
      </button>
      <div className="flex-1 min-w-0">
        <div
          role="slider"
          aria-label="Seek voice note"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(time)}
          onPointerDown={beginSeek}
          onPointerMove={moveSeek}
          onPointerUp={endSeek}
          onPointerCancel={endSeek}
          className="relative flex items-center gap-[2px] h-8 cursor-pointer touch-none select-none"
        >
          {bars.map((h, i) => <span key={i} className={`flex-1 rounded-full ${idle}`} style={{ height: `${Math.round(h * 100)}%`, minWidth: 2 }} />)}
          {/* The played part is the same bars clipped from the left, so the fill moves smoothly with no knob */}
          <span aria-hidden className="absolute inset-0 flex items-center gap-[2px] pointer-events-none" style={{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }}>
            {bars.map((h, i) => <span key={i} className={`flex-1 rounded-full ${accent}`} style={{ height: `${Math.round(h * 100)}%`, minWidth: 2 }} />)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] opacity-80 mt-0.5">
          <span className="tabular-nums">{formatDuration(playing || time > 0 ? time : total)}</span>
          <button onClick={changeSpeed} className="font-bold px-1.5 rounded bg-black/10 dark:bg-white/10">{speed}x</button>
        </div>
      </div>
    </div>
  );
}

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
    if (next) { next.setSpeed(1); start(next); }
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
export default function AudioPlayer({ src, duration = 0, isMe = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(duration);
  const [speed, setSpeedState] = useState(1);
  const bars = useMemo(() => waveformFor(src), [src]);

  const me = useRef<Player>({ src, root: null, speed: 1, setSpeed: () => {}, show: () => {} });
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

  const toggle = () => {
    const p = me.current;
    if (current === p && shared && !shared.paused) shared.pause();
    else start(p);
  };

  const changeSpeed = () => {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    me.current.speed = next;
    setSpeedState(next);
    if (current === me.current && shared) shared.playbackRate = next;
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - rect.left) / rect.width) * total;
    if (current === me.current && shared) shared.currentTime = at;
    else { setTime(at); start(me.current, at); }
  };

  const progress = total ? time / total : 0;
  const accent = isMe ? "bg-white" : "bg-blue-500";
  const idle = isMe ? "bg-white/45" : "bg-gray-400/60 dark:bg-gray-500/60";

  return (
    <div ref={rootRef} data-voice-note className="flex items-center gap-2.5 w-[230px] md:w-[270px] max-w-full">
      <button onClick={toggle} aria-label={playing ? "Pause voice note" : "Play voice note"} className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform ${isMe ? "bg-white/25" : "bg-blue-500 text-white"}`}>
        {playing ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg> : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
      </button>
      <div className="flex-1 min-w-0">
        <div onClick={seek} className="flex items-center gap-[2px] h-8 cursor-pointer">
          {bars.map((h, i) => <span key={i} className={`flex-1 rounded-full ${i / bars.length < progress ? accent : idle}`} style={{ height: `${Math.round(h * 100)}%`, minWidth: 2 }} />)}
        </div>
        <div className="flex items-center justify-between text-[11px] opacity-80 mt-0.5">
          <span className="tabular-nums">{formatDuration(playing || time > 0 ? time : total)}</span>
          <button onClick={changeSpeed} className="font-bold px-1.5 rounded bg-black/10 dark:bg-white/10">{speed}x</button>
        </div>
      </div>
    </div>
  );
}

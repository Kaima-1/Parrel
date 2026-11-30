"use client";

const CSS = `
@keyframes pv-dot{0%,60%,100%{transform:translateY(0);opacity:.35}30%{transform:translateY(-4px);opacity:1}}
@keyframes pv-bar{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}
@keyframes pv-rec{0%{box-shadow:0 0 0 0 rgba(239,68,68,.55)}100%{box-shadow:0 0 0 8px rgba(239,68,68,0)}}
`;

/** Three bouncing dots, in the colour of the surrounding text. */
export function TypingDots({ size = "sm" }: { size?: "sm" | "md" }) {
  const d = size === "md" ? "w-2 h-2" : "w-1.5 h-1.5";
  return (
    <span className="inline-flex items-center gap-1 align-middle h-4" role="img" aria-label="typing">
      <style>{CSS}</style>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`${d} rounded-full bg-current`} style={{ animation: `pv-dot 1.1s ${i * 0.16}s infinite ease-in-out` }} />
      ))}
    </span>
  );
}

const BARS = [0.9, 0.65, 1.1, 0.75, 1, 0.7, 1.05, 0.8, 0.95, 0.68, 1.02];

/** Voice note animation: a pulsing red record dot and a live-looking waveform. */
export function VoiceWave() {
  return (
    <span className="inline-flex items-center gap-2 align-middle" role="img" aria-label="recording a voice note">
      <style>{CSS}</style>
      <span className="w-2.5 h-2.5 rounded-full bg-red-500" style={{ animation: "pv-rec 1.2s infinite ease-out" }} />
      <span className="inline-flex items-center gap-[3px] h-5">
        {BARS.map((s, i) => (
          <span
            key={i}
            className="w-[3px] h-full rounded-full bg-gradient-to-t from-[#5a001e] to-red-400"
            style={{ animation: `pv-bar ${s}s ${-i * 0.11}s infinite ease-in-out` }}
          />
        ))}
      </span>
    </span>
  );
}

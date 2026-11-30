"use client";

const CSS = `
@keyframes pv-dot{0%,60%,100%{transform:translateY(0);opacity:.35}30%{transform:translateY(-4px);opacity:1}}
@keyframes pv-bar{0%,100%{transform:scaleY(.25);opacity:.5}50%{transform:scaleY(1);opacity:1}}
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

const BARS = [0.9, 0.7, 1.05, 0.8, 0.95, 0.75];

/** Voice note: same height and colour as the typing dots, about one dot longer, bars rising and falling like a waveform. */
export function VoiceWave({ size = "sm" }: { size?: "sm" | "md" }) {
  const w = size === "md" ? "w-[4px]" : "w-[3px]";
  return (
    <span className="inline-flex items-center gap-[3px] align-middle h-4" role="img" aria-label="recording a voice note">
      <style>{CSS}</style>
      {BARS.map((s, i) => (
        <span key={i} className={`${w} h-full rounded-full bg-current`} style={{ animation: `pv-bar ${s}s ${-i * 0.13}s infinite ease-in-out` }} />
      ))}
    </span>
  );
}

/** Whatever the other person is doing right now. */
export function LiveDots({ voice, size = "sm" }: { voice?: boolean; size?: "sm" | "md" }) {
  return voice ? <VoiceWave size={size} /> : <TypingDots size={size} />;
}

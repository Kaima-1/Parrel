"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useTheme } from "@/components/providers/ThemeProvider";
import { haptics } from "@/lib/haptics";

type Mode = "light" | "dark";

// The demo phones paint themselves from these colours directly, so the light phone stays light even while the app is dark
const PALETTE: Record<Mode, { bg: string; card: string; text: string; muted: string; line: string; accent: string; chip: string; bar: string }> = {
  light: { bg: "#FBF8F1", card: "#FFFDF8", text: "#1D1418", muted: "#7A7068", line: "#E6DFD0", accent: "#5a001e", chip: "#F4EFE3", bar: "rgba(255,253,248,.85)" },
  dark: { bg: "#000017", card: "#0A084B", text: "#F1EFFA", muted: "#8F8DB3", line: "#15153E", accent: "#D93A70", chip: "#16146A", bar: "rgba(0, 0, 23,.8)" },
};

function MiniPhone({ mode, small = false }: { mode: Mode; small?: boolean }) {
  const c = PALETTE[mode];
  return (
    <div className="demo-phone rounded-[26px] overflow-hidden w-full select-none" style={{ background: c.bg, color: c.text, aspectRatio: "9 / 17.5" }} aria-hidden>
      {/* Status bar and notch */}
      <div className="relative h-5 flex items-center justify-center">
        <span className="absolute top-1.5 h-2 w-12 rounded-full" style={{ background: mode === "dark" ? "#000" : "#1D1418", opacity: 0.9 }} />
      </div>
      {/* Top bar */}
      <div className="px-3 h-7 flex items-center justify-between" style={{ background: c.bar, borderBottom: `1px solid ${c.line}` }}>
        <span className="text-[11px] font-black tracking-tight" style={{ color: mode === "dark" ? c.text : c.accent }}>Parrel</span>
        <span className="flex gap-1.5"><i className="block w-2.5 h-2.5 rounded-full" style={{ background: c.muted, opacity: 0.6 }} /><i className="block w-2.5 h-2.5 rounded-full" style={{ background: c.muted, opacity: 0.6 }} /></span>
      </div>
      {/* A post */}
      <div className="m-2 rounded-2xl overflow-hidden" style={{ background: c.card, border: `1px solid ${c.line}` }}>
        <div className="flex items-center gap-1.5 p-2">
          <span className="w-5 h-5 rounded-full" style={{ background: `linear-gradient(135deg, ${c.accent}, #c98aa2)` }} />
          <span className="text-[9px] font-extrabold">@ada</span>
          <span className="text-[8px]" style={{ color: c.muted }}>2h</span>
        </div>
        <div className="mx-2 rounded-xl" style={{ height: small ? 78 : 96, background: `linear-gradient(145deg, ${c.accent}, ${mode === "dark" ? "#2A0A3F" : "#c98aa2"} 70%, ${mode === "dark" ? "#000017" : "#FBF8F1"})` }} />
        <div className="px-2 pt-2 flex items-center gap-2.5">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill={c.accent} stroke={c.accent} strokeWidth="2"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke={c.text} strokeWidth="2"><path d="M21 12c0 4.4-4 8-9 8-1.5 0-3-.3-4.3-.9L3 20l1.4-3.7C3.5 15 3 13.6 3 12c0-4.4 4-8 9-8s9 3.6 9 8z" /></svg>
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke={c.text} strokeWidth="2"><path d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
        </div>
        <p className="px-2 pb-2 text-[8px]" style={{ color: c.muted }}>1.2K views</p>
      </div>
      {/* Chat bubbles */}
      <div className="px-2 space-y-1">
        <div className="w-3/5 h-4 rounded-full" style={{ background: c.chip }} />
        <div className="w-1/2 h-4 rounded-full ml-auto" style={{ background: mode === "dark" ? "#7A1238" : c.accent }} />
      </div>
    </div>
  );
}

export default function AppearanceSettings() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const f = () => setSystemDark(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  const choose = (t: "light" | "dark" | "system") => { if (t !== theme) haptics.select(); setTheme(t); };
  const effective: Mode = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  const phoneCard = (mode: Mode, label: string) => {
    const on = theme === mode;
    return (
      <button onClick={() => choose(mode)} aria-pressed={on} className={`relative rounded-[30px] p-3 md:p-4 border-2 transition-all press text-left ${on ? "border-[var(--accent)] shadow-xl shadow-[color:var(--accent)]/15 bg-white/70 dark:bg-white/[0.06] backdrop-blur-md" : "border-[var(--glass-line)] bg-transparent"}`}>
        <div className="demo-float" style={{ ["--r" as any]: mode === "light" ? "-1.5deg" : "1.5deg" }}><MiniPhone mode={mode} /></div>
        <div className="mt-3 flex items-center justify-between px-1">
          <span className="font-extrabold text-[15px]">{label}</span>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${on ? "bg-blue-500 text-white scale-100" : "border-2 border-gray-300 dark:border-gray-600 scale-90"}`}>
            {on && <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.2} d="M5 13l4 4L19 7" /></svg>}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="glass border-b sticky top-0 z-40 pt-[env(safe-area-inset-top,0px)]">
          <div className="h-14 px-3 md:px-6 flex items-center gap-2">
            <button onClick={() => router.back()} aria-label="Back" className="w-10 h-10 rounded-full flex items-center justify-center press -ml-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
            <h1 className="text-lg font-extrabold">Appearance</h1>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-4 md:px-8 pt-6 space-y-7">
          {/* Segmented control */}
          <div role="tablist" aria-label="Theme" className="grid grid-cols-3 p-1 rounded-full bg-black/5 dark:bg-white/10 max-w-sm mx-auto">
            {(["light", "dark", "system"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={theme === t} onClick={() => choose(t)} className={`h-9 rounded-full text-sm font-bold capitalize transition-all ${theme === t ? "bg-white dark:bg-[#1D1D4C] shadow-md text-[var(--app-text)]" : "text-gray-500"}`}>{t}</button>
            ))}
          </div>

          {/* The two looks, shown as little phones */}
          <div className="grid grid-cols-2 gap-3 md:gap-6 max-w-xl mx-auto">
            {phoneCard("light", "Light")}
            {phoneCard("dark", "Dark")}
          </div>

          <p className="text-center text-xs text-gray-500">Showing {effective} mode{theme === "system" ? " (from your device)" : ""}.</p>
        </div>
      </main>
    </div>
  );
}

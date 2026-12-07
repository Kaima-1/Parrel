"use client";

import { useEffect, useRef, useState } from "react";
import { attachIosTick } from "@/lib/iosTick";
import { haptics, hapticsEnabled, needsIosSwitch } from "@/lib/haptics";

const BUILD = "haptics-test v1 · b1df450";

/** How the switch is made invisible, which is the part that decides whether iOS still ticks */
type Hidden = "none" | "onePixelClear" | "onePixelFaint" | "fullSizeClear";

function Switch({ hidden }: { hidden: Hidden }) {
  const style: React.CSSProperties =
    hidden === "none" ? { width: 24, height: 24 }
      : hidden === "fullSizeClear" ? { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, pointerEvents: "none" }
      : hidden === "onePixelFaint" ? { position: "absolute", left: 0, top: 0, width: 1, height: 1, opacity: 0.01, pointerEvents: "none" }
      : { position: "absolute", left: 0, top: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" };
  return <input type="checkbox" {...{ switch: "" }} tabIndex={-1} aria-hidden style={style} />;
}

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  const [n, setN] = useState(0);
  return (
    <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4">
      <p className="text-sm font-semibold text-white">{title}</p>
      <p className="mt-0.5 text-xs text-white/60">{hint}</p>
      <div className="mt-3" onClick={() => setN(n + 1)}>
        {children}
      </div>
      <p className="mt-2 text-[11px] text-white/45">taps registered: {n}</p>
    </div>
  );
}

function UseShipped() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ref.current) attachIosTick(ref.current);
  }, []);
  return (
    <button ref={ref} className="w-full h-14 rounded-xl bg-white text-black font-semibold">
      Tap me (the code that ships)
    </button>
  );
}

/** The path the app has always used on iOS 18: clicking a hidden label from script */
function ScriptedTap() {
  const [fired, setFired] = useState(0);
  return (
    <button
      data-no-haptic
      onClick={() => { haptics.tap(); setFired((f) => f + 1); }}
      className="w-full h-14 rounded-xl bg-amber-300 text-black font-semibold"
    >
      Tap me (scripted tick, fires: {fired})
    </button>
  );
}

export default function HapticsTestPage() {
  const [info, setInfo] = useState<string[]>([]);
  const [labels, setLabels] = useState(0);

  useEffect(() => {
    const rows: string[] = [];
    rows.push(`build: ${BUILD}`);
    rows.push(`user agent: ${navigator.userAgent}`);
    rows.push(`platform: ${navigator.platform || "-"} · touch points: ${navigator.maxTouchPoints}`);
    rows.push(`pointer coarse: ${window.matchMedia("(pointer: coarse)").matches}`);
    rows.push(`navigator.vibrate: ${typeof navigator.vibrate === "function" ? "present" : "missing"}`);
    rows.push(`needs iOS switch: ${needsIosSwitch() ? "YES" : "no"}`);
    rows.push(`reduced motion: ${window.matchMedia("(prefers-reduced-motion: reduce)").matches}`);
    rows.push(`app haptics setting: ${hapticsEnabled() ? "on" : "OFF"}`);
    try { rows.push(`saved setting: ${localStorage.getItem("parrel:haptics") ?? "(never set, defaults to on)"}`); } catch { rows.push("saved setting: unreadable"); }
    rows.push("system haptics setting cannot be read from a page");
    // Read the page once it has been given its switches, and show what this device reports
    const t = setTimeout(() => {
      setInfo(rows);
      setLabels(document.querySelectorAll("[data-ios-tick]").length);
    }, 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <main className="min-h-dvh bg-[#0a0a2a] px-4 py-8 text-white">
      <div className="mx-auto w-full max-w-md space-y-3">
        <h1 className="text-2xl font-bold">Haptics check</h1>
        <p className="text-sm text-white/60">
          Tap each row on the iPhone and note which ones tick. The tick is played by iOS itself, so it never
          appears in the page. Row A must tick: if it does not, haptics are off on the phone.
        </p>

        <Row title="A · Plain switch" hint="No tricks at all. A real, visible switch. This is the baseline.">
          <label className="flex items-center justify-center">
            <Switch hidden="none" />
          </label>
        </Row>

        <Row title="B · 1px clear switch behind a label" hint="What ships today: finger lands on a label, the switch is 1px and fully transparent.">
          <label className="relative block h-14 rounded-xl bg-white/15">
            <span className="absolute inset-0 grid place-items-center text-sm">Tap anywhere here</span>
            <Switch hidden="onePixelClear" />
          </label>
        </Row>

        <Row title="C · 1px faint switch behind a label" hint="Same, but the switch is opacity 0.01 instead of 0.">
          <label className="relative block h-14 rounded-xl bg-white/15">
            <span className="absolute inset-0 grid place-items-center text-sm">Tap anywhere here</span>
            <Switch hidden="onePixelFaint" />
          </label>
        </Row>

        <Row title="D · Full-size clear switch" hint="The switch fills the whole row, so your finger touches the control itself.">
          <label className="relative block h-14 rounded-xl bg-white/15 overflow-hidden">
            <span className="absolute inset-0 grid place-items-center text-sm">Tap anywhere here</span>
            <Switch hidden="fullSizeClear" />
          </label>
        </Row>

        <Row title="E · Button with the shipped overlay" hint="A real button, given the switch exactly the way the app does it.">
          <UseShipped />
        </Row>

        <Row title="F · Scripted tick" hint="No switch: this calls the app's haptics function directly, which is what every other screen uses.">
          <ScriptedTap />
        </Row>

        <div className="rounded-2xl border border-white/15 bg-black/40 p-4 text-[11px] leading-relaxed text-white/70">
          <p className="mb-1 text-sm font-semibold text-white">Diagnostics</p>
          {info.map((line) => <p key={line}>{line}</p>)}
          <p>switch labels on this page: {labels}</p>
        </div>
      </div>
    </main>
  );
}

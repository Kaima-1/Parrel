"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { readJson, writeJson } from "@/lib/storage";

const CACHE = "parrel:site-notice";
const SEEN = "parrel:site-notice-dismissed";

/** A slim banner with a message from the Parrel team, for example about planned downtime. It checks at most every 10 minutes and can be dismissed. */
export default function SiteNotice() {
  const [text, setText] = useState("");

  useEffect(() => {
    let live = true;
    const show = (t: string | null) => {
      if (!live) return;
      let dismissed = "";
      try { dismissed = localStorage.getItem(SEEN) || ""; } catch { /* storage blocked */ }
      setText(t && t !== dismissed ? t : "");
    };
    const cached = readJson<{ at: number; text: string } | null>("session", CACHE, null);
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) { show(cached.text); return () => { live = false; }; }
    createClient().rpc("get_site_notice").then(({ data, error }) => {
      if (error) return;
      writeJson("session", CACHE, { at: Date.now(), text: data || "" });
      show(data || "");
    });
    return () => { live = false; };
  }, []);

  if (!text) return null;
  const dismiss = () => { try { localStorage.setItem(SEEN, text); } catch { /* ignore */ } setText(""); };
  return (
    <div role="status" className="fixed left-0 right-0 z-[250] bg-amber-500 text-black text-xs font-bold flex items-center justify-center gap-3 px-3 py-1.5"
      style={{ top: 0, paddingTop: "max(0.375rem, env(safe-area-inset-top, 0px))" }}>
      <span className="text-center">{text}</span>
      <button onClick={dismiss} aria-label="Dismiss message" className="shrink-0 w-5 h-5 rounded-full bg-black/15 leading-none">x</button>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptics } from "@/lib/haptics";
import { createClient } from "@/lib/supabase/client";
import { getFollowingIds } from "@/lib/social";
import Avatar from "@/components/ui/Avatar";
import ColorSlider from "@/features/media/ColorSlider";
import { ApplyTool } from "@/features/media/EditorControls";
import { FONTS, fontOf, hasBox, readableOn, softBack, type TextFont, type TextItem, type TextStyle } from "@/features/media/markup";

interface Props {
  /** The text being edited, or null for a new one */
  initial: TextItem | null;
  onDone: (item: Omit<TextItem, "id" | "x" | "y" | "rot" | "scale">) => void;
  onCancel: () => void;
}

const STYLES: TextStyle[] = ["plain", "box", "soft", "outline"];
const RECENT_KEY = "parrel_recent_locations";
const PREVIEW_W = 340;
const SIZE_MIN = 0.04, SIZE_MAX = 0.16;

/**
 * The text page: the picture fades back, the keyboard is open and you type right where the words will sit.
 * It follows the visible area, so the top bar stays put and the size bar, fonts and colours sit right above the keyboard.
 */
export default function TextComposer({ initial, onDone, onCancel }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(initial?.text ?? "");
  const [color, setColor] = useState(initial?.color ?? "#ffffff");
  const [style, setStyle] = useState<TextStyle>(initial?.style ?? "plain");
  const [font, setFont] = useState<TextFont>(initial?.font ?? "classic");
  const [size, setSize] = useState(initial ? initial.size * initial.scale : 0.085);
  const [fonts, setFonts] = useState(true);
  const [vv, setVv] = useState<{ top: number; h: number } | null>(null);
  const supabase = useMemo(() => createClient(), []);
  const [caret, setCaret] = useState(0);
  const [people, setPeople] = useState<any[]>([]);
  const [locOpen, setLocOpen] = useState(false);
  const [loc, setLoc] = useState("");
  const [recents, setRecents] = useState<string[]>([]);
  const meId = useRef<string | null>(null);
  const followIds = useRef<string[] | null>(null);
  const locInput = useRef<HTMLInputElement>(null);

  // Follow the visible area: when the keyboard opens the page can scroll on iPhone, which used to push the top bar away
  useEffect(() => {
    const v = window.visualViewport;
    const sync = () => {
      window.scrollTo(0, 0);
      setVv(v ? { top: v.offsetTop, h: v.height } : null);
    };
    sync();
    v?.addEventListener("resize", sync);
    v?.addEventListener("scroll", sync);
    window.addEventListener("scroll", sync);
    const html = document.documentElement, prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { v?.removeEventListener("resize", sync); v?.removeEventListener("scroll", sync); window.removeEventListener("scroll", sync); html.style.overflow = prev; };
  }, []);

  // The keyboard was already opened by the Text button (iPhone only allows it straight from a tap); this takes the focus over
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const t = setTimeout(() => el.focus(), 120);
    return () => clearTimeout(t);
  }, []);
  const keepKeyboard = () => { const el = area.current; if (el && document.activeElement !== el) el.focus(); };

  // ---- Mentions: an @ before the cursor lists the people whose name matches ----
  const mention = useMemo(() => {
    const m = text.slice(0, caret).match(/(^|\s)@([A-Za-z0-9_.]{0,30})$/);
    return m ? { q: m[2], start: caret - m[2].length - 1 } : null;
  }, [text, caret]);
  useEffect(() => {
    if (!mention) { setPeople([]); return; }
    let off = false;
    const t = setTimeout(async () => {
      try {
        if (!meId.current) meId.current = (await supabase.auth.getUser()).data.user?.id ?? null;
        const me = meId.current;
        let rows: any[] = [];
        if (mention.q) {
          const q = mention.q.replace(/[%_]/g, "");
          let query = supabase.from("profiles").select("id, username, display_name, avatar_url").or(`username.ilike.${q}%,display_name.ilike.${q}%`).limit(8);
          if (me) query = query.neq("id", me);
          const { data } = await query;
          rows = (data || []).sort((a: any, b: any) => Number(b.username?.toLowerCase().startsWith(q.toLowerCase())) - Number(a.username?.toLowerCase().startsWith(q.toLowerCase())));
        } else if (me) {
          if (!followIds.current) followIds.current = await getFollowingIds(supabase, me);
          if (followIds.current.length) {
            const { data } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", followIds.current.slice(0, 40)).limit(8);
            rows = data || [];
          }
        }
        if (!off) setPeople(rows.slice(0, 6));
      } catch { if (!off) setPeople([]); }
    }, 140);
    return () => { off = true; clearTimeout(t); };
  }, [mention, supabase]);

  const putCaret = (pos: number) => requestAnimationFrame(() => { const el = area.current; if (!el) return; el.focus(); el.setSelectionRange(pos, pos); setCaret(pos); });
  const insertAt = (piece: string) => {
    const el = area.current;
    const a = el?.selectionStart ?? text.length, b = el?.selectionEnd ?? a;
    const lead = piece === "@" && a > 0 && !/\s/.test(text[a - 1]) ? " " : "";
    const next = (text.slice(0, a) + lead + piece + text.slice(b)).slice(0, 200);
    setText(next);
    putCaret(Math.min(next.length, a + lead.length + piece.length));
  };
  const pickMention = (u: any) => {
    if (!mention) return;
    haptics.select();
    const next = (text.slice(0, mention.start) + "@" + u.username + " " + text.slice(caret)).slice(0, 200);
    setText(next);
    setPeople([]);
    putCaret(Math.min(next.length, mention.start + u.username.length + 2));
  };

  // ---- Location: type a place or pick one you used lately ----
  const openLoc = () => {
    haptics.select();
    try { setRecents(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").slice(0, 5)); } catch { setRecents([]); }
    setLoc(""); setLocOpen(true);
    setTimeout(() => locInput.current?.focus(), 30);
  };
  const addLoc = (name: string) => {
    const v = name.trim();
    if (!v) return;
    haptics.success();
    try { localStorage.setItem(RECENT_KEY, JSON.stringify([v, ...recents.filter((x) => x !== v)].slice(0, 5))); } catch { /* ignore */ }
    setLocOpen(false);
    insertAt(`\u{1F4CD} ${v}`);
  };

  const f = fontOf(font);
  const fs = size * PREVIEW_W;
  const pad = hasBox(style) ? fs * 0.34 : 0;
  const finish = () => {
    haptics.success();
    if (!text.trim()) return onCancel();
    onDone({ text: text.replace(/\s+$/g, ""), color, style, font, size });
  };
  const cycleStyle = () => { haptics.select(); setStyle((s) => STYLES[(STYLES.indexOf(s) + 1) % STYLES.length]); };

  const base: React.CSSProperties = {
    fontFamily: f.family, fontWeight: f.weight, fontSize: fs, lineHeight: 1.22, textAlign: "center", letterSpacing: f.track ? `${f.track}em` : undefined,
    whiteSpace: "pre-wrap", overflowWrap: "anywhere", wordBreak: "break-word", margin: 0, border: 0,
  };
  const shown = f.upper ? text.toUpperCase() : text;
  const fg = style === "box" ? readableOn(color) : color;
  const backing = style === "box" ? color : style === "soft" ? softBack(color) : "transparent";
  const glyphShadow = style === "outline"
    ? "-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 0 #000"
    : style === "plain" ? "0 1px 8px rgba(0,0,0,.5)" : "none";
  const caretColor = style === "box" && fg === "#000000" ? "#000" : style === "soft" && readableOn(color) === "#000000" ? "#000" : "#fff";

  // Size bar: drag anywhere on it. It never takes focus, so the keyboard stays open
  const setFromY = (clientY: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const t = 1 - Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    setSize(Math.round((SIZE_MIN + t * (SIZE_MAX - SIZE_MIN)) * 1000) / 1000);
  };
  const frac = (size - SIZE_MIN) / (SIZE_MAX - SIZE_MIN);

  const glass = "bg-white/10 backdrop-blur-xl border border-white/20";
  const style_ = vv ? { top: vv.top, height: vv.h, background: "rgba(0,0,23,.78)", WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)" } as React.CSSProperties : { background: "rgba(0,0,23,.78)", WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)" } as React.CSSProperties;

  return createPortal(
    <div className={`fixed left-0 right-0 ${vv ? "" : "top-0 bottom-0"} z-[640] flex flex-col text-white anim-fade select-none`} role="dialog" aria-modal="true" aria-label="Add text" style={style_}>
      {/* Top bar stays at the top of what you can see */}
      <div className="shrink-0 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
        <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.tap(); onCancel(); }} aria-label="Cancel" className={`w-10 h-10 rounded-full ${glass} flex items-center justify-center press`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        <div className="flex items-center gap-2">
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setFonts((v) => !v); }} aria-label="Text styles" aria-pressed={fonts} className={`h-10 min-w-10 px-3.5 rounded-full flex items-center justify-center press text-[15px] ${fonts ? "bg-white text-black" : glass}`} style={{ fontFamily: f.family, fontWeight: f.weight }}>Aa</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={cycleStyle} aria-label="Text background" className={`h-10 w-10 rounded-full ${glass} flex items-center justify-center press`}>
            <span className={`w-6 h-6 rounded-md flex items-center justify-center text-[14px] font-extrabold leading-none ${style === "box" ? "bg-white text-black" : style === "soft" ? "bg-white/35 text-white" : style === "outline" ? "border-2 border-white" : "border border-dashed border-white/60"}`}>A</span>
          </button>
        </div>
        <ApplyTool onClick={finish} label="Apply text" />
      </div>

      {/* The words, with a background that hugs every line */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center pl-16 pr-6" onClick={keepKeyboard}>
        <div className="relative w-full max-w-[360px] max-h-full overflow-y-auto no-scrollbar">
          <div aria-hidden style={{ ...base, color: fg, textShadow: glyphShadow, WebkitTextStroke: undefined }}>
            {hasBox(style)
              ? <span style={{ background: backing, color: fg, padding: `${fs * 0.04}px ${pad}px`, borderRadius: fs * 0.3, WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{shown}</span>
              : shown}
            {"\u200b"}
            {!shown && <span style={{ color: "rgba(255,255,255,.4)" }}>Type something</span>}
          </div>
          <textarea
            ref={area}
            value={text}
            onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); }}
            onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
            onKeyUp={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
            maxLength={200}
            aria-label="Text"
            enterKeyHint="enter"
            autoCapitalize="sentences"
            className="absolute inset-0 w-full h-full resize-none bg-transparent outline-none overflow-hidden"
            style={{ ...base, paddingLeft: pad, paddingRight: pad, color: "transparent", WebkitTextFillColor: "transparent", caretColor }}
          />
        </div>
      </div>

      {/* Size bar on the left edge: always one drag away, never closes the keyboard */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2" style={{ marginTop: -20 }} onPointerDown={(e) => e.preventDefault()}>
        <span className="text-[17px] font-bold text-white/80 leading-none">A</span>
        <div
          ref={track}
          role="slider"
          aria-label="Text size"
          aria-orientation="vertical"
          aria-valuemin={4}
          aria-valuemax={16}
          aria-valuenow={Math.round(size * 100)}
          className="relative w-9 h-[190px] touch-none flex justify-center cursor-pointer"
          onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setFromY(e.clientY); haptics.tap(); }}
          onPointerMove={(e) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) setFromY(e.clientY); }}
          onPointerUp={() => { haptics.select(); keepKeyboard(); }}
        >
          <span className="absolute inset-y-0 w-[6px] rounded-full bg-white/20 backdrop-blur-xl" />
          <span className="absolute bottom-0 w-[6px] rounded-full bg-white" style={{ height: `${frac * 100}%` }} />
          <span className="absolute w-7 h-7 rounded-full bg-white shadow-lg border border-black/10" style={{ bottom: `calc(${frac * 100}% - 14px)` }} />
        </div>
        <span className="text-[11px] font-bold text-white/80 leading-none">A</span>
      </div>

      {/* Above the keyboard: fonts, the colour bar, then Mention and Location */}
      <div className="shrink-0 relative" onPointerDown={(e) => e.preventDefault()}>
        {/* People list for an @ */}
        {mention && people.length > 0 && !locOpen && (
          <div role="listbox" aria-label="People to mention" data-plain-cursor className="absolute bottom-full inset-x-3 mb-2 rounded-[26px] bg-[#0b0a3a]/85 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden anim-pop">
            <p className="px-4 pt-3 pb-1 text-[11px] font-bold tracking-wide text-white/50 uppercase">{mention.q ? "People" : "People you follow"}</p>
            <div className="max-h-[210px] overflow-y-auto overscroll-contain no-scrollbar pb-1.5">
              {people.map((u) => (
                <button key={u.id} role="option" onPointerDown={(e) => e.preventDefault()} onClick={() => pickMention(u)} className="w-full flex items-center gap-3 px-3 py-1.5 text-left active:bg-white/10">
                  <Avatar url={u.avatar_url} name={u.username} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-tight truncate">{u.display_name || u.username}</span>
                    <span className="block text-[12.5px] text-white/55 leading-tight truncate">@{u.username}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Place picker */}
        {locOpen && (
          <div className="absolute bottom-full inset-x-3 mb-2 rounded-[26px] bg-[#0b0a3a]/85 backdrop-blur-2xl border border-white/15 shadow-2xl p-3 anim-pop" data-plain-cursor onPointerDown={(e) => e.stopPropagation()} role="dialog" aria-label="Add location">
            <div className="flex items-center gap-2">
              <input
                ref={locInput}
                value={loc}
                onChange={(e) => setLoc(e.target.value.slice(0, 60))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLoc(loc); } }}
                placeholder="Where are you?"
                enterKeyHint="done"
                className="flex-1 min-w-0 h-10 px-4 rounded-full bg-white/10 border border-white/15 text-[15px] text-white placeholder-white/40 outline-none"
                style={{ fontSize: 16 }}
              />
              <button onClick={() => addLoc(loc)} disabled={!loc.trim()} className="h-10 px-4 rounded-full bg-white text-black text-[14px] font-bold press disabled:opacity-40">Add</button>
              <button onClick={() => { setLocOpen(false); putCaret(text.length); }} aria-label="Close" className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center press"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            {recents.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {recents.map((r) => <button key={r} onClick={() => addLoc(r)} className="h-8 px-3.5 rounded-full bg-white/10 border border-white/15 text-[13.5px] font-semibold press max-w-full truncate">{r}</button>)}
              </div>
            )}
          </div>
        )}

        {fonts && (
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar px-4 pb-2.5">
            {FONTS.map((x) => (
              <button key={x.key} onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setFont(x.key); }} aria-pressed={font === x.key} aria-label={`${x.label} style`}
                className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[19px] leading-none press transition-transform ${font === x.key ? "bg-white text-black scale-105" : "bg-white/12 backdrop-blur-xl text-white"}`}
                style={{ fontFamily: x.family, fontWeight: x.weight }}>Aa</button>
            ))}
          </div>
        )}
        <div className="px-5 pb-2.5"><ColorSlider value={color} onChange={setColor} keepFocus /></div>
        <div className="flex items-center gap-2 px-3 pb-3 pt-2 bg-black/45 backdrop-blur-xl border-t border-white/10">
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => { haptics.select(); setLocOpen(false); insertAt("@"); }} className="flex-1 min-w-0 h-12 rounded-2xl bg-white/[0.08] border border-white/12 flex items-center gap-2.5 px-3 press active:bg-white/15">
            <span className="w-8 h-8 rounded-xl bg-sky-400/20 text-sky-200 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M16 12a4 4 0 11-8 0 4 4 0 018 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-3.5 7.1" /></svg>
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-[14px] font-bold leading-tight">Mention</span>
              <span className="block text-[10.5px] text-white/45 leading-tight truncate">Tag someone</span>
            </span>
          </button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={openLoc} className="flex-1 min-w-0 h-12 rounded-2xl bg-white/[0.08] border border-white/12 flex items-center gap-2.5 px-3 press active:bg-white/15">
            <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-200 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M12 21s-7-5.6-7-11a7 7 0 1114 0c0 5.4-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" /></svg>
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-[14px] font-bold leading-tight">Place</span>
              <span className="block text-[10.5px] text-white/45 leading-tight truncate">Add a location</span>
            </span>
          </button>
        </div>
        <div className="h-[env(safe-area-inset-bottom)] bg-black/45" />
      </div>
    </div>,
    document.body
  );
}

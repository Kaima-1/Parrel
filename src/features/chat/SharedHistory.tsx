"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import SwipePane from "@/components/ui/SwipePane";
import { useRouter } from "next/navigation";
import SharedPreview, { classifyMessage } from "@/features/chat/SharedPreview";
import ActionOverlay from "@/components/ui/ActionOverlay";
import type { MenuAction } from "@/types/ui";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import LongPressArea from "@/components/ui/LongPressArea";
import { Attachment, formatBytes } from "@/features/chat/media/types";
import { fileInfo } from "@/features/chat/media/FileViewer";
import { downloadFile } from "@/lib/download";
import { haptic } from "@/lib/haptics";
import CachedImage from "@/components/ui/CachedImage";

export type Tab = "media" | "posts" | "products" | "links" | "files";
const URL_PATTERN = /https?:\/\/[^\s]+/g;

interface Entry { key: string; message: any; url: string; kind: "image" | "video" | "audio" | "file"; name?: string; size?: number; mime?: string }

interface Props {
  /** Messages in the chat, oldest first, without the ones deleted for this person */
  messages: any[];
  myId: string;
  nameOf: (senderId: string) => string;
  onOpenMedia: (items: Attachment[], index: number) => void;
  onOpenFile: (file: Attachment) => void;
  onGoToMessage: (messageId: string) => void;
  onForward: (message: any) => void;
  onDelete: (messages: any[]) => void;
  onDeleteItem?: (message: any, url: string) => void;
  onToast: (text: string) => void;
  /** Switches to a tab from outside, for example "All media" in the photo viewer. A new n re-applies the same tab. */
  tabRequest?: { tab: Tab; n: number } | null;
}

const P = {
  view: "M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  share: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
  save: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
  msg: "M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4-.83L3 20l1.3-3.9A7.6 7.6 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  check: "M5 13l4 4L19 7",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  copy: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z",
  link: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1",
  store: "M3 9l1-5h16l1 5M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
const Icon = ({ d, cls = "w-5 h-5" }: { d: string; cls?: string }) => <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>;


// A photo or video square. Memoized, so ticking items in select mode never reloads the pictures.
const MediaTile = memo(function MediaTile({ url, kind }: { url: string; kind: string }) {
  return (
    <div className="relative aspect-square bg-gray-200 dark:bg-[#0A084B] overflow-hidden">
      {kind === "video"
        ? <><video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /><span className="absolute bottom-1 left-1 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center"><svg className="w-3 h-3 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></>
        : <CachedImage src={url} alt="" draggable={false} className="w-full h-full object-cover" />}
    </div>
  );
});

// Everything that was shared in a conversation: photos and videos, posts, products, links and files.
// Tap to open. Press and hold (or use the ... button on desktop) for quick actions. Select to act on many at once.
export default function SharedHistory({ messages, myId, nameOf, onOpenMedia, onOpenFile, onGoToMessage, onForward, onDelete, onDeleteItem, onToast, tabRequest }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("media");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [menu, setMenu] = useState<{ title: string; preview: React.ReactNode; actions: MenuAction[] } | null>(null);

  useEffect(() => {
    if (!tabRequest) return;
    setTab(tabRequest.tab);
    setSelecting(false);
    setSelected(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabRequest?.n]);

  const g = useMemo(() => {
    const media: Entry[] = [], files: Entry[] = [], posts: Entry[] = [], products: Entry[] = [], links: Entry[] = [];
    const entry = (m: any, key: string, extra: Partial<Entry> = {}): Entry => ({ key, message: m, url: "", kind: "file", ...extra });
    for (const m of [...messages].reverse()) {
      // Secret (view once or timer) media never shows in the history
      if (m.attachments?.length) {
        if (m.view_mode && m.view_mode !== "keep") continue;
        m.attachments.forEach((a: any, i: number) => {
          const key = `${m.id}:${i}`;
          if (a.kind === "image" || a.kind === "video") media.push(entry(m, key, { url: a.url, kind: a.kind }));
          else files.push(entry(m, key, { url: a.url, kind: a.kind, name: a.kind === "audio" ? "Voice note" : a.name || "File", size: a.size, mime: a.mime }));
        });
        continue;
      }
      const { kind } = classifyMessage(m.content || "");
      if (kind === "image" || kind === "video") media.push(entry(m, `${m.id}:c`, { url: m.content, kind }));
      else if (kind === "post") posts.push(entry(m, `${m.id}:c`));
      else if (kind === "product" || kind === "store") products.push(entry(m, `${m.id}:c`));
      else (String(m.content || "").match(URL_PATTERN) || []).forEach((url: string, i: number) => links.push(entry(m, `${m.id}:l${i}`, { url })));
    }
    return { media, posts, products, links, files };
  }, [messages]);

  const list: Entry[] = g[tab];
  const mediaItems: Attachment[] = useMemo(() => g.media.map((e) => ({
    url: e.url, kind: e.kind as "image" | "video",
    meta: { messageId: e.message.id, senderName: e.message.sender_id === myId ? "You" : nameOf(e.message.sender_id), at: e.message.created_at, mine: e.message.sender_id === myId },
  })), [g.media, myId, nameOf]);
  const fileAtt = (e: Entry): Attachment => ({
    url: e.url, kind: e.kind, name: e.name, size: e.size, mime: e.mime,
    meta: { messageId: e.message.id, senderName: e.message.sender_id === myId ? "You" : nameOf(e.message.sender_id), at: e.message.created_at, mine: e.message.sender_id === myId },
  });

  const tabs: { key: Tab; label: string }[] = [
    { key: "media", label: "Media" }, { key: "posts", label: "Posts" }, { key: "products", label: "Products" }, { key: "links", label: "Links" }, { key: "files", label: "Files" },
  ];

  const toggle = (key: string) => { haptic(5); setSelected((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; }); };
  const startSelect = (key?: string) => { setSelecting(true); setSelected(key ? new Set([key]) : new Set()); };
  const stopSelect = () => { setSelecting(false); setSelected(new Set()); };
  const changeTab = (t: Tab) => { setTab(t); stopSelect(); };

  // ----- Swipe across items to select them, like the Photos app on iPhone -----
  // Start on an item while selecting, then drag sideways (or down) over more items. Starting the drag on a ticked item un-ticks the ones you cross.
  const lane = useRef<HTMLDivElement>(null);
  const sweep = useRef<{ x: number; y: number; mode: "add" | "remove"; locked: boolean; seen: Set<string>; anchor?: number } | null>(null);
  const orderRef = useRef<string[]>([]);
  // The iPhone haptic switch sits above the item, so the whole stack is searched for the item under the finger
  const keyAt = (x: number, y: number) =>
    (document.elementsFromPoint(x, y) as HTMLElement[])
      .map((el) => el.closest?.("[data-item-key]") as HTMLElement | null)
      .find(Boolean)
      ?.getAttribute("data-item-key") || null;
  // Like iOS Photos: the first item you touch is the anchor, and everything between it and your finger in reading order is
  // picked up, so dragging down (or letting the list scroll while you hold) takes whole rows at a time.
  const apply = (key: string | null) => {
    const sw = sweep.current;
    if (!key || !sw) return;
    const order = orderRef.current;
    const to = order.indexOf(key);
    if (to < 0) return;
    if (sw.anchor === undefined) sw.anchor = to;
    const [a, b] = sw.anchor <= to ? [sw.anchor, to] : [to, sw.anchor];
    const fresh = order.slice(a, b + 1).filter((k) => !sw.seen.has(k));
    if (fresh.length === 0) return;
    fresh.forEach((k) => sw.seen.add(k));
    setSelected((cur) => { const n = new Set(cur); fresh.forEach((k) => { if (sw.mode === "add") n.add(k); else n.delete(k); }); return n; });
    haptic(4);
  };
  useEffect(() => {
    const el = lane.current;
    if (!el || !selecting) return;
    // Drag straight away, like the Photos app: the item you touch is the anchor and every item you pass is picked up,
    // in any direction. There is no press and hold before it starts.
    let scroller: HTMLElement | null = el.parentElement;
    while (scroller && scroller !== document.body && !(scroller.scrollHeight > scroller.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    let fy = 0, fx = 0, raf = 0;
    const EDGE = 130;
    // While a drag selection is going, the list scrolls by itself when the finger nears the top or bottom edge,
    // so the selection never stalls at the edge of the screen.
    const auto = () => {
      raf = 0;
      if (!sweep.current?.locked || !scroller || scroller === document.body) return;
      const r = scroller.getBoundingClientRect();
      let speed = 0;
      if (fy > r.bottom - EDGE) speed = Math.min(1, (fy - (r.bottom - EDGE)) / EDGE) * 22;
      else if (fy < r.top + EDGE) speed = -Math.min(1, ((r.top + EDGE) - fy) / EDGE) * 22;
      if (speed) {
        scroller.scrollTop += speed;
        apply(keyAt(fx, fy));
        raf = requestAnimationFrame(auto);
      } else raf = requestAnimationFrame(auto);
    };
    const onStart = (e: TouchEvent) => {
      const k = keyAt(e.touches[0].clientX, e.touches[0].clientY);
      if (!k) { sweep.current = null; return; }
      sweep.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: (selectedRef.current.has(k) ? "remove" : "add") as "add" | "remove", locked: false, seen: new Set<string>() };
    };
    const onMove = (e: TouchEvent) => {
      const sw = sweep.current;
      if (!sw) return;
      const t = e.touches[0];
      fx = t.clientX; fy = t.clientY;
      if (!sw.locked) {
        // A tiny wobble is still a tap. Anything more starts selecting at once, with no press and hold.
        if (Math.abs(t.clientX - sw.x) < 8 && Math.abs(t.clientY - sw.y) < 8) return;
        sw.locked = true;
        apply(keyAt(sw.x, sw.y));
        if (!raf) raf = requestAnimationFrame(auto);
      }
      e.preventDefault();
      apply(keyAt(t.clientX, t.clientY));
    };
    const onEnd = () => { sweep.current = null; if (raf) cancelAnimationFrame(raf); raf = 0; };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchmove", onMove); el.removeEventListener("touchend", onEnd); el.removeEventListener("touchcancel", onEnd); if (raf) cancelAnimationFrame(raf); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecting]);
  // Mouse: press on an item and drag across others
  const onMouseDown = (e: React.MouseEvent) => {
    if (!selecting || e.button !== 0) return;
    const k = keyAt(e.clientX, e.clientY);
    if (!k) return;
    sweep.current = { x: e.clientX, y: e.clientY, mode: selected.has(k) ? "remove" : "add", locked: false, seen: new Set() };
    const move = (ev: MouseEvent) => { const sw = sweep.current; if (!sw) return; if (!sw.locked && Math.hypot(ev.clientX - sw.x, ev.clientY - sw.y) > 6) { sw.locked = true; apply(keyAt(sw.x, sw.y)); } if (sw.locked) apply(keyAt(ev.clientX, ev.clientY)); };
    const up = () => { sweep.current = null; window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  };

  orderRef.current = list.map((e) => e.key);
  const picked = list.filter((e) => selected.has(e.key));
  const pickedMessages = Array.from(new Map(picked.map((e) => [e.message.id, e.message])).values());

  const absolute = (path: string) => (path.startsWith("/") ? `${window.location.origin}${path}` : path);
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); onToast("Link copied"); } catch { onToast("Could not copy"); } };
  const saveEntries = async (entries: Entry[]) => {
    const saveable = entries.filter((e) => e.kind !== "audio" && e.url);
    if (!saveable.length) return;
    onToast(saveable.length > 1 ? `Saving ${saveable.length} items...` : "Saving...");
    for (const e of saveable) await downloadFile(e.url, e.name || "parrel");
  };

  const pathOf = (e: Entry) => classifyMessage(e.message.content || "").url || "";

  // Quick actions are different for each kind of thing: a product can be opened or its link copied, a photo can be saved
  const actionsFor = (e: Entry): MenuAction[] => {
    const goto: MenuAction = { label: "Go to message", icon: P.msg, onClick: () => onGoToMessage(e.message.id) };
    const select: MenuAction = { label: "Select", icon: P.check, onClick: () => startSelect(e.key) };
    const share: MenuAction = { label: "Share", icon: P.share, onClick: () => onForward(e.message) };
    const singleAtt = (tab === "media" || tab === "files") && !!e.url && Array.isArray(e.message.attachments) && e.message.attachments.length > 0;
    const del: MenuAction = { label: "Delete", icon: P.trash, danger: true, onClick: () => (singleAtt && onDeleteItem ? onDeleteItem(e.message, e.url) : onDelete([e.message])) };
    const info = classifyMessage(e.message.content || "");
    if (tab === "media") return [
      { label: "View", icon: P.view, onClick: () => onOpenMedia(mediaItems, g.media.indexOf(e)) },
      share, { label: "Save to device", icon: P.save, onClick: () => saveEntries([e]) }, goto, select, del,
    ];
    if (tab === "posts") return [
      { label: "View post", icon: P.view, onClick: () => router.push(pathOf(e)) },
      share, { label: "Copy link", icon: P.copy, onClick: () => copy(absolute(pathOf(e))) }, goto, select, del,
    ];
    if (tab === "products") return [
      { label: info.kind === "store" ? "Visit store" : "View product", icon: info.kind === "store" ? P.store : P.view, onClick: () => router.push(pathOf(e)) },
      share, { label: info.kind === "store" ? "Copy store link" : "Copy product link", icon: P.copy, onClick: () => copy(absolute(pathOf(e))) }, goto, select, del,
    ];
    if (tab === "links") return [
      { label: "Open link", icon: P.link, onClick: () => window.open(e.url, "_blank", "noopener") },
      { label: "Copy link", icon: P.copy, onClick: () => copy(e.url) }, share, goto, select, del,
    ];
    return [
      { label: "Open", icon: P.view, onClick: () => onOpenFile(fileAtt(e)) },
      ...(e.kind === "audio" ? [] : [{ label: "Save to device", icon: P.save, onClick: () => saveEntries([e]) }]),
      share, goto, select, del,
    ];
  };

  const open = (e: Entry) => {
    if (tab === "media") onOpenMedia(mediaItems, g.media.indexOf(e));
    else if (tab === "posts" || tab === "products") router.push(pathOf(e));
    else if (tab === "links") window.open(e.url, "_blank", "noopener");
    else onOpenFile(fileAtt(e));
  };

  const titleOf = (e: Entry) => (tab === "media" ? "Photo or video" : tab === "posts" ? "Post" : tab === "products" ? (classifyMessage(e.message.content || "").kind === "store" ? "Store" : "Product") : tab === "links" ? e.url : e.name || "File");
  const previewOf = (e: Entry): React.ReactNode => {
    if (tab === "media") return e.kind === "video"
      ? <video src={`${e.url}#t=0.1`} muted playsInline className="w-[72vw] max-h-[34dvh] object-cover" />
      : <img src={e.url} alt="" className="w-[72vw] max-h-[34dvh] object-cover" />;
    if (tab === "posts" || tab === "products") return <div className="w-[78vw]"><SharedPreview content={e.message.content} fluid /></div>;
    return <div className="w-[78vw] px-4 py-3 rounded-2xl bg-white dark:bg-[#16146A] text-sm font-semibold break-all">{tab === "links" ? e.url : e.name}</div>;
  };

  // One tappable item: tap opens (or ticks it while selecting), press and hold shows quick actions.
  // This is a plain function that returns elements, NOT a component. A component declared inside another component
  // gets a new identity on every render, so React threw away and rebuilt every thumbnail (and reloaded every photo and video)
  // each time something was ticked. That was the flicker.
  const renderItem = (e: Entry, children: React.ReactNode, className = "") => {
    const on = selected.has(e.key);
    const openMenu = () => setMenu({ title: titleOf(e), preview: previewOf(e), actions: actionsFor(e) });
    return (
      <LongPressArea key={e.key} onLongPress={() => (selecting ? undefined : openMenu())} className={`group relative ${className}`}>
        <div role="button" data-no-dim data-item-key={e.key} tabIndex={0} aria-label={titleOf(e)} aria-pressed={selecting ? on : undefined}
          onClick={() => (selecting ? toggle(e.key) : open(e))}
          onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); if (selecting) toggle(e.key); else open(e); } }}
          className="relative cursor-pointer">
          {children}
          {/* Posts and products contain links of their own, so a layer on top makes the whole card one tap target */}
          {(tab === "posts" || tab === "products") && <span className="absolute inset-0 z-10" />}
          {selecting && (
            <span className={`absolute top-1.5 left-1.5 z-20 w-6 h-6 rounded-full border-2 flex items-center justify-center ${on ? "bg-blue-500 border-blue-500 text-white" : "border-white/90 bg-black/25"}`}>
              {on && <Icon d={P.check} cls="w-4 h-4" />}
            </span>
          )}
          {/* Selected tint is an overlay, so the picture itself never moves or resizes */}
          {selecting && on && <span className="absolute inset-0 z-10 ring-2 ring-inset ring-blue-500 rounded-2xl bg-blue-500/20 pointer-events-none" />}
        </div>
        {!selecting && (
          <button onClick={() => openMenu()} aria-label="Quick actions" className="hidden md:flex absolute top-1.5 right-1.5 z-20 w-8 h-8 rounded-full bg-black/60 text-white items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"><Icon d={P.more} cls="w-5 h-5" /></button>
        )}
      </LongPressArea>
    );
  };

  const empty = (text: string) => <div className="text-center py-12 px-6"><p className="text-sm text-gray-500">{text}</p></div>;
  const monthOf = (e: Entry) => new Date(e.message.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  // Photos and videos, grouped by month
  const mediaGroups = useMemo(() => {
    const out: { label: string; items: Entry[] }[] = [];
    for (const e of g.media) { const label = monthOf(e); const last = out[out.length - 1]; if (last && last.label === label) last.items.push(e); else out.push({ label, items: [e] }); }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.media]);

  const allSelected = list.length > 0 && selected.size === list.length;
  const canSave = picked.some((e) => e.kind !== "audio" && e.url && (tab === "media" || tab === "files"));

  return (
    <div className="pb-24 min-h-[60dvh]">
      {/* Sticky tab bar: tiles with counts, so what is in the chat can be seen at a glance */}
      <div role="tablist" className="sticky top-0 z-20 -mx-4 px-4 py-2 glass-strong flex gap-2 overflow-x-auto no-scrollbar border-b border-[var(--glass-line)]">
        {tabs.map((t) => {
          const on = tab === t.key;
          return (
            <button key={t.key} role="tab" aria-selected={on} onClick={() => changeTab(t.key)} className={`shrink-0 h-10 px-4 rounded-full flex items-center justify-center press transition-colors ${on ? "bg-[var(--accent)] text-white shadow-lg shadow-[color:var(--accent)]/25" : "bg-black/[0.05] dark:bg-white/[0.07] text-gray-700 dark:text-gray-300"}`}>
              <span className="text-[14px] font-bold leading-none">{t.label}</span>
            </button>
          );
        })}
      </div>

      {list.length > 0 && (
        <div className="flex items-center justify-between gap-2 my-2 min-h-[44px]">
          <p className="text-sm text-gray-500 min-w-0 flex-1 truncate">{selecting ? (selected.size ? `${selected.size} selected` : "Tap or drag to select") : `${list.length} ${list.length === 1 ? "item" : "items"}`}</p>
          {selecting ? (
            <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
              <button onClick={() => { haptic(6); setSelected(allSelected ? new Set() : new Set(list.map((e) => e.key))); }} className="h-10 px-3 rounded-full text-sm font-bold whitespace-nowrap text-[var(--accent)] active:bg-[var(--accent)]/10">{allSelected ? "Select none" : "Select all"}</button>
              <button onClick={stopSelect} className="h-10 px-3 rounded-full text-sm font-semibold whitespace-nowrap active:bg-black/5 dark:active:bg-white/10">Done</button>
            </div>
          ) : <button onClick={() => startSelect()} className="h-10 px-4 rounded-full text-sm font-bold bg-black/[0.05] dark:bg-white/10 press">Select</button>}
        </div>
      )}

      <SwipePane enabled={!selecting} index={Math.max(0, tabs.findIndex((x) => x.key === tab))} count={tabs.length} onIndex={(i) => changeTab(tabs[i].key)} className="min-h-[40dvh]">
      <div ref={lane} onMouseDown={onMouseDown} className="select-lane" data-selecting={selecting ? 1 : 0}>
      {tab === "media" && (g.media.length === 0 ? empty("No photos or videos yet. Anything you share will show up here.") : (
        <div className="space-y-4">
          {mediaGroups.map((grp) => (
            <section key={grp.label}>
              <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-1.5">{grp.label}</h4>
              <div className="grid grid-cols-3 gap-0.5 rounded-xl overflow-hidden">
                {grp.items.map((e) => (
                  renderItem(e, <MediaTile url={e.url} kind={e.kind} />)
                ))}
              </div>
            </section>
          ))}
        </div>
      ))}

      {tab === "posts" && (g.posts.length === 0 ? empty("No posts shared yet.") : (
        <div className="space-y-2">{g.posts.map((e) => renderItem(e, <SharedPreview content={e.message.content} fluid />))}</div>
      ))}

      {tab === "products" && (g.products.length === 0 ? empty("No products or stores shared yet.") : (
        <div className="space-y-2">{g.products.map((e) => renderItem(e, <SharedPreview content={e.message.content} fluid />))}</div>
      ))}

      {tab === "files" && (g.files.length === 0 ? empty("No files or voice notes shared yet.") : (
        <div className="space-y-1.5">
          {g.files.map((e) => {
            const d = fileInfo(e.name, e.mime);
            return renderItem(e, (
<div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-gray-50 dark:bg-[#0A084B] border border-gray-100 dark:border-gray-800">
                  <span className={`w-11 h-11 rounded-xl ${e.kind === "audio" ? "bg-pink-500" : d.tint} text-white text-[11px] font-black flex items-center justify-center shrink-0`}>{e.kind === "audio" ? "MIC" : d.label}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold truncate">{e.name}</span>
                    <span className="block text-xs text-gray-500 truncate">{[formatBytes(e.size), new Date(e.message.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })].filter(Boolean).join(" · ")}</span>
                  </span>
                </div>
            ));
          })}
        </div>
      ))}

      {tab === "links" && (g.links.length === 0 ? empty("No links shared yet.") : (
        <div className="space-y-1.5">
          {g.links.map((e) => {
            let host = e.url;
            try { host = new URL(e.url).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
            return renderItem(e, (
<div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-gray-50 dark:bg-[#0A084B] border border-gray-100 dark:border-gray-800">
                  <span className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0"><Icon d={P.link} cls="w-5 h-5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{host}</span><span className="block text-xs text-blue-500 truncate">{e.url}</span></span>
                </div>
            ));
          })}
        </div>
      ))}

      </div>
      </SwipePane>

      {/* Actions for the selected items. They stay at the bottom, where a thumb reaches. */}
      {selecting && (
        <div className="fixed md:absolute inset-x-0 bottom-0 z-40 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] glass-strong border-t border-[var(--glass-line)] anim-sheet">
          <div className="max-w-md mx-auto flex items-center gap-2">
            {canSave && <button onClick={() => { saveEntries(picked); stopSelect(); }} disabled={!selected.size} className="flex-1 h-12 rounded-full bg-black/[0.06] dark:bg-white/10 font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2"><Icon d={P.save} />Save</button>}
            <button onClick={() => { onForward(pickedMessages[0]); stopSelect(); }} disabled={pickedMessages.length !== 1} className="flex-1 h-12 rounded-full bg-black/[0.06] dark:bg-white/10 font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2"><Icon d={P.share} />Share</button>
            <button onClick={() => { if (picked.length === 1 && (tab === "media" || tab === "files") && picked[0].url && Array.isArray(picked[0].message.attachments) && onDeleteItem) onDeleteItem(picked[0].message, picked[0].url); else onDelete(pickedMessages); stopSelect(); }} disabled={!selected.size} className="flex-1 h-12 rounded-full bg-red-500 text-white dark:bg-red-500/20 dark:text-red-400 font-semibold text-sm whitespace-nowrap disabled:opacity-40 flex items-center justify-center gap-2 shadow-[0_8px_18px_-10px_rgba(239,68,68,0.9)] dark:shadow-none"><Icon d={P.trash} />Delete</button>
          </div>
        </div>
      )}

      {/* Press and hold popup on phones, a card on desktop */}
      {menu && (
        <>
          <ActionOverlay preview={menu.preview} actions={menu.actions.map((a) => ({ ...a, onClick: () => { setMenu(null); a.onClick(); } }))} onClose={() => setMenu(null)} />
          <div className="hidden md:block">
            <ChoiceSheet title={menu.title.length > 40 ? `${menu.title.slice(0, 38)}...` : menu.title} choices={menu.actions.map((a) => ({ label: a.label, danger: a.danger, onClick: a.onClick }))} onClose={() => setMenu(null)} />
          </div>
        </>
      )}
    </div>
  );
}

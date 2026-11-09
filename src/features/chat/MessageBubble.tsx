"use client";

import { useEffect, useRef, useState } from "react";
import SharedPreview, { classifyMessage, previewMessage } from "@/features/chat/SharedPreview";
import ActionOverlay from "@/components/ui/ActionOverlay";
import AudioPlayer from "@/features/chat/media/AudioPlayer";
import { Attachment, QUICK_REACTIONS, firstEmoji, formatBytes } from "@/features/chat/media/types";
import { downloadFile } from "@/lib/download";
import { haptic } from "@/lib/haptics";

export { QUICK_REACTIONS };

interface Props {
  message: any;
  isMe: boolean;
  myId: string;
  replyTo?: any | null;
  reactions: { id: string; user_id: string; emoji: string }[];
  isLastMine: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onForward: () => void;
  onUnsend: () => void;
  onOpenMedia: (items: Attachment[], index: number) => void;
  onOpenSecret: () => void;
}

type Popup = null | { kind: "emoji" | "more"; top: number; left: number };

const Icon = ({ d }: { d: string }) => (
  <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} /></svg>
);

const LONG_PRESS_MS = 420;

// Media thumbnails use fixed shapes so nothing resizes while the chat scrolls: one photo is 4:5, several are squares
function MediaGrid({ items, onOpen }: { items: Attachment[]; onOpen: (index: number) => void }) {
  const shown = items.slice(0, 4);
  const extra = items.length - 4;
  const cols = items.length === 1 ? "grid-cols-1" : "grid-cols-2";
  return (
    <div className={`grid ${cols} gap-0.5 rounded-[22px] overflow-hidden border border-black/10 dark:border-white/10 w-[250px] md:w-[290px] max-w-full`}>
      {shown.map((a, i) => (
        <button key={a.url} onClick={() => onOpen(i)} className={`relative overflow-hidden bg-gray-200 dark:bg-gray-800 ${items.length === 1 ? "aspect-[4/5]" : "aspect-square"} ${items.length === 3 && i === 0 ? "col-span-2 !aspect-[2/1]" : ""}`}>
          {a.kind === "video" ? (
            <>
              <video src={`${a.url}#t=0.1`} preload="metadata" muted playsInline className="absolute inset-0 w-full h-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center"><span className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center"><svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span>
            </>
          ) : (
            <img src={a.url} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
          )}
          {extra > 0 && i === 3 && <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-2xl font-bold">+{extra}</span>}
        </button>
      ))}
    </div>
  );
}

export default function MessageBubble({ message, isMe, myId, replyTo, reactions, isLastMine, onReact, onReply, onForward, onUnsend, onOpenMedia, onOpenSecret }: Props) {
  const [popup, setPopup] = useState<Popup>(null);
  const [copied, setCopied] = useState(false);
  const [pressing, setPressing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const pressTimer = useRef<any>(null);
  const visualTimer = useRef<any>(null);
  const [customEmoji, setCustomEmoji] = useState(false);
  const [typedEmoji, setTypedEmoji] = useState("");
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);

  const atts: Attachment[] = message.attachments || [];
  const mode: string = message.view_mode || "keep";
  const isSecret = atts.length > 0 && mode !== "keep";
  const shared = atts.length === 0 ? classifyMessage(message.content).kind : null;
  const media = atts.filter((a) => a.kind === "image" || a.kind === "video");
  const audio = atts.filter((a) => a.kind === "audio");
  const files = atts.filter((a) => a.kind === "file");
  const hasCaption = atts.length > 0 && (message.content || "").trim().length > 0;
  const bareContent = !isSecret && (shared || (media.length > 0 && audio.length === 0 && files.length === 0));

  useEffect(() => {
    if (!popup) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(`[data-msg-popup="${message.id}"]`)) setPopup(null); };
    const closeScroll = () => setPopup(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", closeScroll, true);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); window.removeEventListener("scroll", closeScroll, true); };
  }, [popup, message.id]);

  // ----- Long press (phones) -----
  const cancelPress = () => { clearTimeout(pressTimer.current); clearTimeout(visualTimer.current); setPressing(false); pressStart.current = null; };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    pressStart.current = { x: e.clientX, y: e.clientY };
    longPressed.current = false;
    // The squeeze animation starts a moment later so a quick tap never moves the thing being tapped
    visualTimer.current = setTimeout(() => setPressing(true), 170);
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setPressing(false);
      window.getSelection()?.removeAllRanges();
      haptic([12, 30, 18]);
      setSheet(true);
    }, LONG_PRESS_MS);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pressStart.current) return;
    if (Math.hypot(e.clientX - pressStart.current.x, e.clientY - pressStart.current.y) > 10) cancelPress();
  };
  // A long press must not also open the link or media underneath it
  const swallowClick = (e: React.MouseEvent) => {
    if (longPressed.current) { e.preventDefault(); e.stopPropagation(); longPressed.current = false; }
  };

  // ----- Desktop hover popups -----
  const openPopup = (kind: "emoji" | "more", e: React.MouseEvent) => {
    e.stopPropagation();
    if (popup?.kind === kind) return setPopup(null);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const width = kind === "more" ? 224 : 270;
    const height = kind === "more" ? 190 : 52;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
    const top = rect.top - height - 8 > 8 ? rect.top - height - 8 : rect.bottom + 8;
    setPopup({ kind, top, left });
  };

  const copyText = message.content?.trim() || atts[0]?.url || "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(copyText); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
    setPopup(null);
  };

  const grouped = reactions.reduce<Record<string, { count: number; mine: boolean }>>((acc, r) => {
    acc[r.emoji] = acc[r.emoji] || { count: 0, mine: false };
    acc[r.emoji].count += 1;
    if (r.user_id === myId) acc[r.emoji].mine = true;
    return acc;
  }, {});

  const bubble = isMe ? "bg-[#3797F0] text-white" : "bg-[#EFEFEF] dark:bg-[#262626] text-black dark:text-white";
  const time = new Date(message.created_at).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  // Exactly three quick actions on hover: emoji, forward, more
  const actions = (
    <div className="hidden md:flex absolute top-1/2 -translate-y-1/2 items-center gap-0.5 text-gray-500 dark:text-gray-400 transition-opacity opacity-0 invisible group-hover/msg:opacity-100 group-hover/msg:visible" style={isMe ? { right: "100%", paddingRight: 6 } : { left: "100%", paddingLeft: 6 }}>
      <button onClick={(e) => openPopup("emoji", e)} aria-label="React" title="React" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors"><Icon d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></button>
      <button onClick={(e) => { e.stopPropagation(); onForward(); }} aria-label="Forward" title="Forward" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors"><Icon d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></button>
      <button onClick={(e) => openPopup("more", e)} aria-label="More" title="More" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors"><svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
    </div>
  );

  // ----- Message content -----
  const secretCard = () => {
    const opened = !!message.opened_at;
    const isVideo = atts[0]?.kind === "video";
    const label = isVideo ? "Video" : "Photo";
    const rule = mode === "once" ? "View once" : `${message.timer_seconds || 5}s timer`;
    const iconPath = mode === "once" ? "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" : "M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z";
    if (isMe) {
      return (
        <div className={`flex items-center gap-3 px-4 py-3 rounded-[22px] border-2 border-dashed ${opened ? "border-gray-300 dark:border-gray-600 text-gray-500" : "border-blue-400 text-blue-500"} bg-transparent`}>
          <span className="w-9 h-9 rounded-full border-2 border-current flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d={iconPath} /></svg></span>
          <div><p className="text-sm font-bold">{label} · {rule}</p><p className="text-xs opacity-80">{opened ? "Opened" : "Not opened yet"}</p></div>
        </div>
      );
    }
    return opened ? (
      <div className="flex items-center gap-3 px-4 py-3 rounded-[22px] border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-500">
        <span className="w-9 h-9 rounded-full border-2 border-dashed border-current flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d={iconPath} /></svg></span>
        <div><p className="text-sm font-bold">Opened</p><p className="text-xs opacity-80">{label} · {rule}</p></div>
      </div>
    ) : (
      <button onClick={onOpenSecret} className="flex items-center gap-3 px-4 py-3 rounded-[22px] bg-gradient-to-r from-violet-500 to-blue-500 text-white shadow-md shadow-violet-500/25 active:scale-[0.97] transition-transform text-left">
        <span className="w-9 h-9 rounded-full bg-white/25 flex items-center justify-center animate-pulse"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d={iconPath} /></svg></span>
        <div><p className="text-sm font-bold">{label} · {rule}</p><p className="text-xs opacity-90">Tap to view</p></div>
      </button>
    );
  };

  const bubbleClass = bareContent || isSecret || atts.length > 0 ? "" : `px-4 py-2.5 rounded-[22px] break-words [overflow-wrap:anywhere] ${bubble}`;

  let body: React.ReactNode;
  if (isSecret) body = secretCard();
  else if (atts.length > 0) {
    body = (
      <div className="flex flex-col gap-1.5 items-inherit">
        {media.length > 0 && <MediaGrid items={media} onOpen={(i) => onOpenMedia(media, i)} />}
        {audio.map((a) => (
          <div key={a.url} className={`px-3 py-2.5 rounded-[22px] ${bubble}`}><AudioPlayer src={a.url} duration={a.duration} isMe={isMe} /></div>
        ))}
        {files.map((f) => (
          <button key={f.url} onClick={() => downloadFile(f.url, f.name || "file")} className={`flex items-center gap-3 px-3 py-2.5 rounded-[22px] w-[250px] max-w-full text-left ${bubble}`}>
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isMe ? "bg-white/25" : "bg-blue-500 text-white"}`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg></span>
            <span className="min-w-0"><span className="block text-sm font-semibold truncate">{f.name || "File"}</span><span className="block text-xs opacity-75">{formatBytes(f.size)} · Tap to save</span></span>
          </button>
        ))}
        {hasCaption && <p className={`px-4 py-2.5 rounded-[22px] text-[15px] whitespace-pre-wrap break-words ${bubble}`}>{message.content}</p>}
      </div>
    );
  } else if (shared) {
    body = <SharedPreview content={message.content} onOpenMedia={(url) => onOpenMedia([{ url, kind: "image" }], 0)} />;
  } else {
    body = <p className="whitespace-pre-wrap text-[15px] leading-snug">{message.content}</p>;
  }

  return (
    <div className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
      {replyTo && (
        <div className="max-w-[75%] md:max-w-[55%] mb-[-8px] px-3.5 pt-2 pb-3.5 rounded-[18px] text-xs bg-gray-200/70 dark:bg-[#1c1c1c] text-gray-600 dark:text-gray-400 truncate">
          Replying to: {previewMessage(replyTo)}
        </div>
      )}

      <div className={`group/msg relative max-w-[84%] md:max-w-[62%] ${isMe ? "items-end" : "items-start"}`}>
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={cancelPress}
          onPointerCancel={cancelPress}
          onPointerLeave={cancelPress}
          onClickCapture={swallowClick}
          onContextMenu={(e) => { if (window.matchMedia("(pointer: coarse)").matches) e.preventDefault(); }}
          style={{ WebkitTouchCallout: "none" } as React.CSSProperties}
          className={`touch-nosel transition-transform duration-200 ease-out ${pressing ? "scale-[0.96] brightness-90" : "scale-100"} ${bubbleClass}`}
        >
          {body}
        </div>
        {actions}
      </div>

      {popup?.kind === "emoji" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left }} className="fixed z-[140] flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-700 shadow-xl anim-pop">
          {customEmoji ? (
            <input autoFocus value={typedEmoji} placeholder="Type an emoji" onChange={(e) => { setTypedEmoji(e.target.value); const em = firstEmoji(e.target.value); if (em) { onReact(em); setPopup(null); setCustomEmoji(false); setTypedEmoji(""); } }} className="w-32 bg-transparent outline-none text-lg" />
          ) : (
            <>
              {QUICK_REACTIONS.map((e) => <button key={e} onClick={() => { haptic(8); onReact(e); setPopup(null); }} className="text-xl hover:scale-125 active:scale-95 transition-transform">{e}</button>)}
              <button onClick={() => setCustomEmoji(true)} aria-label="Choose any emoji" className="w-7 h-7 rounded-full bg-gray-100 dark:bg-[#3a3a3a] flex items-center justify-center text-gray-600 dark:text-gray-300"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M12 5v14m7-7H5" /></svg></button>
            </>
          )}
        </div>
      )}

      {popup?.kind === "more" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left, width: 224 }} className="fixed z-[140] bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl py-1 anim-pop">
          <p className="px-4 py-2.5 text-xs text-gray-500 border-b border-gray-100 dark:border-gray-700">{time}</p>
          <button onClick={() => { setPopup(null); onReply(); }} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-[#333]">Reply<Icon d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></button>
          {copyText && <button onClick={copy} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-[#333]">Copy<Icon d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></button>}
          {isMe && <button onClick={() => { setPopup(null); onUnsend(); }} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">Unsend<Icon d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></button>}
        </div>
      )}

      {sheet && (
        <ActionOverlay
          align={isMe ? "right" : "left"}
          onClose={() => setSheet(false)}
          onReact={(e) => { haptic(8); onReact(e); setSheet(false); }}
          preview={<div className={`touch-nosel max-w-[88vw] ${bubbleClass}`}>{body}</div>}
          actions={[
            { label: "Reply", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6", onClick: () => { setSheet(false); onReply(); } },
            { label: "Share", icon: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8", onClick: () => { setSheet(false); onForward(); } },
            ...(copyText && !isSecret ? [{ label: "Copy", icon: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z", onClick: () => { setSheet(false); copy(); } }] : []),
            ...(!isSecret && atts.some((a) => a.kind === "image" || a.kind === "video") ? [{ label: "Save to device", icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4", onClick: () => { setSheet(false); const first = atts.find((a) => a.kind === "image" || a.kind === "video"); if (first) downloadFile(first.url, "stylesphere"); } }] : []),
            ...(isMe ? [{ label: "Unsend", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => { setSheet(false); onUnsend(); } }] : []),
          ]}
        />
      )}

      {Object.keys(grouped).length > 0 && (
        <div className={`flex gap-1 mt-0.5 ${isMe ? "justify-end" : ""}`}>
          {Object.entries(grouped).map(([emoji, g]) => (
            <button key={emoji} onClick={() => { haptic(6); onReact(emoji); }} className={`px-1.5 py-0.5 rounded-full text-xs border ${g.mine ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700" : "bg-white dark:bg-[#262626] border-gray-200 dark:border-gray-700"}`}>
              {emoji}{g.count > 1 && <span className="ml-0.5 font-semibold">{g.count}</span>}
            </button>
          ))}
        </div>
      )}

      {copied && <span className="text-[11px] text-gray-400 mt-0.5">Copied</span>}
      {isLastMine && isMe && <span className="text-[11px] text-gray-400 mt-0.5 mr-1">{message.is_read ? "Seen" : "Sent"}</span>}
    </div>
  );
}

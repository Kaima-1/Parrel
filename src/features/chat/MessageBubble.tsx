"use client";

import { clampRatio, bubbleWidth } from "@/lib/mediaShape";
import { linkify } from "@/lib/linkify";
import { showToast } from "@/lib/toast";
import { memo, useEffect, useState } from "react";
import SharedPreview, { classifyMessage, previewMessage } from "@/features/chat/SharedPreview";
import { ReplyQuote } from "@/features/chat/ReplyChip";
import { useSwipeReply } from "@/hooks/useSwipeReply";
import CachedImage from "@/components/ui/CachedImage";
import ActionOverlay from "@/components/ui/ActionOverlay";
import AudioPlayer from "@/features/chat/media/AudioPlayer";
import { localPreviewFor } from "@/lib/localPreview";
import { Attachment, QUICK_REACTIONS, formatBytes } from "@/features/chat/media/types";
import dynamic from "next/dynamic";
// The emoji library and its list of emoji only download when it is first opened
const EmojiLibrary = dynamic(() => import("@/components/ui/EmojiLibrary"), { ssr: false });
import { recordEmoji, useEmojiSuggestions } from "@/lib/emojiStore";
import { downloadFile } from "@/lib/download";
import { haptic } from "@/lib/haptics";
import { useLongPress } from "@/hooks/useLongPress";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import { MENU_CARD } from "@/components/ui/menuStyles";
import PopRow from "@/components/ui/PopRow";
import type { MenuAction } from "@/types/ui";
import { canShareNative, shareNative } from "@/lib/share";
import { formatSentAt } from "@/lib/dayLabel";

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
  onDelete: () => void;
  onOpenMedia: (items: Attachment[], index: number) => void;
  /** Tap on a shared post card with media: open the full post media preview with the engagement dock */
  onOpenPost?: (postId: string) => void;
  onOpenFile: (file: Attachment) => void;
  onOpenSecret: () => void;
  /** Selecting several messages at once: a circle sits left of every bubble and a tap ticks it */
  selectionMode?: boolean;
  selected?: boolean;
  onStartSelect?: () => void;
  onSelectToggle?: () => void;
}

type Popup = null | { kind: "emoji" | "more"; top: number; left: number };

const Icon = ({ d }: { d: string }) => (
  <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} /></svg>
);

const LONG_PRESS_MS = 420;
// Long messages show this much at first, and each Show more reveals the next chunk
const CHUNK = 480;

function LongText({ text, className = "", linkClass = "text-sky-500 dark:text-sky-300" }: { text: string; className?: string; linkClass?: string }) {
  const [shown, setShown] = useState(CHUNK);
  const over = text.length > shown;
  let visible = text;
  if (over) {
    const cut = text.lastIndexOf(" ", shown);
    visible = text.slice(0, cut > shown - 80 ? cut : shown);
  }
  return (
    <p className={`whitespace-pre-wrap ${className}`}>
      {linkify(visible, linkClass)}
      {over && <>{"... "}<button onClick={(e) => { e.stopPropagation(); setShown((n) => n + CHUNK); }} className="font-bold underline underline-offset-2 opacity-90 press">Show more</button></>}
    </p>
  );
}

// A single photo or video keeps the shape it had while uploading (its real width and height). Several are squares.
function MediaGrid({ items, onOpen, inBubble = false }: { items: Attachment[]; onOpen: (index: number) => void; inBubble?: boolean }) {
  const shown = items.slice(0, 4);
  const extra = items.length - 4;
  const single = items.length === 1;
  // Older messages have no saved size, so it is read from the picture or video itself once it loads
  const [measured, setMeasured] = useState<number | null>(null);
  const first = items[0];
  const ratio = first?.width && first?.height ? first.width / first.height : measured;
  const cols = single ? "grid-cols-1" : "grid-cols-2";
  const box = single
    ? { width: `min(${bubbleWidth(ratio)}px, 78vw)` }
    : undefined;
  return (
    <div className={`grid ${cols} gap-0.5 overflow-hidden max-w-full ${inBubble ? "rounded-[16px]" : "rounded-[22px] border border-black/10 dark:border-white/10"} ${single ? "" : "w-[250px] md:w-[290px]"}`} style={box}>
      {shown.map((a, i) => (
        <button key={a.url} onClick={() => onOpen(i)} className={`relative overflow-hidden bg-gray-200 dark:bg-gray-800 ${single ? "" : "aspect-square"} ${items.length === 3 && i === 0 ? "col-span-2 !aspect-[2/1]" : ""}`} style={single ? { aspectRatio: clampRatio(ratio) } : undefined}>
          {a.kind === "video" ? (
            <>
              <video src={`${a.url}#t=0.1`} poster={localPreviewFor(a.url)} preload="metadata" muted playsInline onLoadedMetadata={(e) => { const v = e.currentTarget; if (single && v.videoHeight) setMeasured(v.videoWidth / v.videoHeight); }} className="absolute inset-0 w-full h-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center"><span className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center"><svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span>
            </>
          ) : (
            <>
              {localPreviewFor(a.url) && <img src={localPreviewFor(a.url)} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />}
              <CachedImage src={a.url} alt="" draggable={false} onLoad={(e) => { const im = e.currentTarget; if (single && im.naturalHeight) setMeasured(im.naturalWidth / im.naturalHeight); }} className="absolute inset-0 w-full h-full object-cover" />
            </>
          )}
          {extra > 0 && i === 3 && <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-2xl font-bold">+{extra}</span>}
        </button>
      ))}
    </div>
  );
}

function MessageBubble({ message, isMe, myId, replyTo, reactions, isLastMine, onReact, onReply, onForward, onDelete, onOpenMedia, onOpenPost, onOpenFile, onOpenSecret, selectionMode = false, selected = false, onStartSelect, onSelectToggle }: Props) {
  // Links are a different colour from the bubble text so they read as links: light blue on your bubble, blue on theirs
  const linkCls = isMe ? "text-sky-200" : "text-blue-600 dark:text-sky-300";
  const [popup, setPopup] = useState<Popup>(null);
  const [copied, setCopied] = useState(false);
  const [info, setInfo] = useState(false);
  const [saved, setSaved] = useState<"" | "saving" | "saved" | "failed">("");
  const [sheet, setSheet] = useState(false);
  const [library, setLibrary] = useState(false);
  const { suggested } = useEmojiSuggestions(6);
  const react = (emoji: string) => { recordEmoji(emoji); onReact(emoji); setPopup(null); };
  const { pressing, bind } = useLongPress({ onLongPress: () => { if (selectionMode) onSelectToggle?.(); else setSheet(true); }, ms: LONG_PRESS_MS });
  // Swipe your own bubble to the left, or the other person's to the right, to reply
  const swipe = useSwipeReply({ dir: isMe ? -1 : 1, onReply: () => { haptic(10); onReply(); }, disabled: selectionMode });

  const atts: Attachment[] = message.attachments || [];
  const mode: string = message.view_mode || "keep";
  const isSecret = atts.length > 0 && mode !== "keep";
  const shared = atts.length === 0 ? classifyMessage(message.content).kind : null;
  const media = atts.filter((a) => a.kind === "image" || a.kind === "video");
  const audio = atts.filter((a) => a.kind === "audio");
  const files = atts.filter((a) => a.kind === "file");
  const hasCaption = atts.length > 0 && (message.content || "").trim().length > 0;
  const mediaCaption = hasCaption && media.length > 0;
  const bareContent = !isSecret && (shared || (media.length > 0 && audio.length === 0 && files.length === 0));

  // Desktop popups close when you click outside them or scroll
  useOutsideDismiss(!!popup, (t) => !!t.closest?.(`[data-msg-popup="${message.id}"]`), () => setPopup(null));
  useEffect(() => {
    if (!popup) return;
    const closeScroll = () => setPopup(null);
    window.addEventListener("scroll", closeScroll, true);
    return () => window.removeEventListener("scroll", closeScroll, true);
  }, [popup]);

  // ----- Desktop hover popups -----
  const openPopup = (kind: "emoji" | "more", e: React.MouseEvent) => {
    e.stopPropagation();
    if (popup?.kind === kind) return setPopup(null);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const width = kind === "more" ? 272 : 270;
    const height = kind === "more" ? 330 : 52;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
    const top = rect.top - height - 8 > 8 ? rect.top - height - 8 : rect.bottom + 8;
    setPopup({ kind, top, left });
  };

  const copyText = message.content?.trim() || atts[0]?.url || "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(copyText); showToast("Copied"); } catch { /* ignore */ }
    setPopup(null);
  };

  const grouped = reactions.reduce<Record<string, { count: number; mine: boolean }>>((acc, r) => {
    acc[r.emoji] = acc[r.emoji] || { count: 0, mine: false };
    acc[r.emoji].count += 1;
    if (r.user_id === myId) acc[r.emoji].mine = true;
    return acc;
  }, {});

  const bubble = isMe ? "bg-[var(--bubble-me)] text-white" : "bg-[#EFE9DB] dark:bg-[#16146A] text-black dark:text-white";
  const time = formatSentAt(message.created_at);

  // One list of options for the press and hold sheet on phones and the three dot menu on desktop (WhatsApp style).
  // Save is offered for photos, videos, voice notes and files, never for a view once or timed photo.
  const savable = !isSecret ? atts : [];
  const saveAll = async () => {
    if (savable.length === 0) return;
    setSaved("saving");
    let failed = 0;
    for (const a of savable) { const r = await downloadFile(a.url, a.name || "parrel"); if (r === "failed") failed += 1; }
    setSaved(failed ? "failed" : "saved");
    setTimeout(() => setSaved(""), 2200);
  };
  const bubbleActions: MenuAction[] = [
    { label: "Reply", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6", onClick: () => { setSheet(false); setPopup(null); onReply(); } },
    { label: "Forward", icon: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8", onClick: () => { setSheet(false); setPopup(null); onForward(); } },
    ...(copyText && !isSecret ? [{ label: "Copy", hint: atts.length ? "Copies the link to the file" : undefined, icon: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z", onClick: () => { setSheet(false); copy(); } }] : []),
    ...(savable.length > 0 ? [{ label: savable.length > 1 ? `Save ${savable.length} items` : "Save", hint: "Keeps a copy on your device", icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4", onClick: () => { setSheet(false); setPopup(null); void saveAll(); } }] : []),
    ...(copyText && !isSecret && canShareNative() ? [{ label: "Share", icon: "M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13", onClick: () => { setSheet(false); setPopup(null); void shareNative({ text: message.content || undefined, url: !message.content && atts[0]?.url ? atts[0].url : undefined }); } }] : []),
    { label: "Delete", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => { setSheet(false); setPopup(null); if (onStartSelect) onStartSelect(); else onDelete(); } },
  ];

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
      <div className={`flex flex-col gap-1.5 ${isMe ? "items-end" : "items-start"}`}>
        {media.length > 0 && (mediaCaption ? (
          <div className={`flex w-fit max-w-[84%] flex-col rounded-[28px] p-4 md:max-w-[62%] ${bubble}`}>
            <div className="px-0.5 pt-0.5 pb-3 text-[17px] leading-snug break-words [overflow-wrap:anywhere]">
              <LongText text={message.content} linkClass={linkCls} />
            </div>
            <MediaGrid items={media} onOpen={(i) => onOpenMedia(media, i)} inBubble />
          </div>
        ) : <MediaGrid items={media} onOpen={(i) => onOpenMedia(media, i)} />)}
        {audio.map((a) => (
          <div key={a.url} className={`px-3 py-2.5 rounded-[22px] ${bubble}`}><AudioPlayer src={a.url} duration={a.duration} isMe={isMe} /></div>
        ))}
        {files.map((f) => (
          <button key={f.url} onClick={() => onOpenFile(f)} className={`flex items-center gap-3 px-3 py-2.5 rounded-[22px] w-[250px] max-w-full text-left ${bubble}`}>
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isMe ? "bg-white/25" : "bg-blue-500 text-white"}`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg></span>
            <span className="min-w-0"><span className="block text-sm font-semibold truncate">{f.name || "File"}</span><span className="block text-xs opacity-75">{formatBytes(f.size)} · Tap to open</span></span>
          </button>
        ))}
        {hasCaption && !mediaCaption && <div className={`w-fit max-w-full px-4 py-2.5 rounded-[22px] text-[17px] leading-snug break-words [overflow-wrap:anywhere] ${bubble}`}><LongText text={message.content} linkClass={linkCls} /></div>}
      </div>
    );
  } else if (shared) {
    const note = classifyMessage(message.content).note;
    // The post, product or store comes first and the note written with it comes after
    body = note ? (
      <div className={`flex flex-col gap-1.5 ${isMe ? "items-end" : "items-start"}`}>
        <SharedPreview content={message.content} onOpenMedia={(url, kind) => onOpenMedia([{ url, kind: kind ?? "image" }], 0)} onOpenPost={onOpenPost} />
        <div className={`px-4 py-2.5 rounded-[22px] break-words [overflow-wrap:anywhere] text-[17px] ${bubble}`}><LongText text={note} linkClass={linkCls} /></div>
      </div>
    ) : <SharedPreview content={message.content} onOpenMedia={(url, kind) => onOpenMedia([{ url, kind: kind ?? "image" }], 0)} onOpenPost={onOpenPost} />;
  } else {
    body = <LongText text={message.content} className="text-[17px] leading-snug" linkClass={linkCls} />;
  }

  return (
    <div id={`msg-${message.id}`} className={`flex flex-col rounded-2xl ${isMe ? "items-end" : "items-start"} ${selectionMode ? "pl-10" : ""}`}>
      {replyTo && <ReplyQuote replyTo={replyTo} isMe={isMe} />}

      <div className={`group/msg relative max-w-[84%] md:max-w-[62%] swipe-lane ${isMe ? "items-end" : "items-start"}`} {...swipe.bind}>
        {/* The reply arrow waits behind the bubble and lights up once the swipe is far enough */}
        <span aria-hidden data-on={swipe.armed ? 1 : 0} className={`reply-hint md:hidden absolute top-1/2 -mt-4 w-8 h-8 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center ${isMe ? "left-full ml-2" : "right-full mr-2"}`} style={{ transform: `scale(${swipe.armed ? 1 : 0.7})`, opacity: Math.min(1, Math.abs(swipe.dx) / 40) }}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
        </span>
        <div
          {...bind}
          style={{ WebkitTouchCallout: "none", transform: swipe.dx ? `translateX(${swipe.dx}px)` : undefined, transition: swipe.dragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)" } as React.CSSProperties}
          className={`touch-nosel relative ${pressing && !swipe.dragging ? "scale-[0.96] brightness-90" : "scale-100"} ${bubbleClass}`}
        >
          {body}
          {selectionMode && (
            <>
              <span onClick={onSelectToggle} className={`absolute inset-0 z-30 rounded-[22px] ${selected ? "ring-2 ring-inset ring-blue-500 bg-blue-500/15" : ""}`} />
              <button onClick={onSelectToggle} aria-label={selected ? "Deselect message" : "Select message"} aria-pressed={selected} className={`absolute -left-10 top-1/2 -translate-y-1/2 z-40 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${selected ? "bg-blue-500 border-blue-500 text-white" : "border-gray-400 dark:border-gray-500 bg-[var(--app-bg)]"}`}>
                {selected && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
              </button>
            </>
          )}
        </div>
        {!selectionMode && actions}
      </div>

      {popup?.kind === "emoji" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left }} className="fixed z-[140] flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#191947] border border-gray-200 dark:border-gray-700 shadow-xl anim-pop">
          {suggested.map((e) => <button key={e} onClick={() => { haptic(8); react(e); }} className="text-xl hover:scale-125 active:scale-95 transition-transform">{e}</button>)}
          <button onClick={() => setLibrary(true)} aria-label="More emoji" className="w-7 h-7 rounded-full bg-gray-100 dark:bg-[#2A2A5E] flex items-center justify-center text-gray-600 dark:text-gray-300"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M12 5v14m7-7H5" /></svg></button>
        </div>
      )}

      {library && <EmojiLibrary onPick={react} onClose={() => { setLibrary(false); setPopup(null); }} />}

      {popup?.kind === "more" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left, width: 272 }} className={`fixed z-[140] ${MENU_CARD} anim-pop`}>
          <p className="px-4 pt-2 pb-1 text-xs text-gray-500">{time}</p>
          {bubbleActions.map((a) => <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} danger={a.danger} onClick={a.onClick} />)}
        </div>
      )}

      {sheet && (
        <ActionOverlay
          meta={time}
          align={isMe ? "right" : "left"}
          onClose={() => setSheet(false)}
          onReact={(e) => { haptic(8); onReact(e); setSheet(false); }}
          preview={<div className={`touch-nosel max-w-[88vw] ${bubbleClass}`}>{body}</div>}
          actions={bubbleActions}
        />
      )}

      {Object.keys(grouped).length > 0 && (
        <div className={`flex gap-1 mt-0.5 ${isMe ? "justify-end" : ""}`}>
          {Object.entries(grouped).map(([emoji, g]) => (
            <button key={emoji} onClick={() => { haptic(6); onReact(emoji); }} className={`px-1.5 py-0.5 rounded-full text-xs border ${g.mine ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700" : "bg-white dark:bg-[#191947] border-gray-200 dark:border-gray-700"}`}>
              {emoji}{g.count > 1 && <span className="ml-0.5 font-semibold">{g.count}</span>}
            </button>
          ))}
        </div>
      )}

      {saved && <span className="text-[11px] text-gray-400 mt-0.5">{saved === "saving" ? "Saving..." : saved === "saved" ? "Saved" : "Could not save"}</span>}
      {info && <span className="text-[11px] text-gray-400 mt-0.5">{isMe ? `Sent ${time}${message.is_read ? ", seen" : ""}` : `Received ${time}`}</span>}
      {isLastMine && isMe && <span className="text-[11px] text-gray-400 mt-0.5 mr-1">{message.is_read ? "Seen" : "Sent"}</span>}
    </div>
  );
}

// Handlers are read through a ref on the page, so only real changes redraw a bubble. Sending or receiving one message no longer redraws the whole history.
const sameReactions = (a: Props["reactions"], b: Props["reactions"]) => a === b || (a.length === b.length && a.every((r, i) => r.id === b[i].id && r.emoji === b[i].emoji && r.user_id === b[i].user_id));
export default memo(MessageBubble, (a, b) =>
  a.message === b.message && a.replyTo === b.replyTo && a.isMe === b.isMe && a.isLastMine === b.isLastMine && a.myId === b.myId && a.selectionMode === b.selectionMode && a.selected === b.selected && sameReactions(a.reactions, b.reactions));

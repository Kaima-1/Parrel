"use client";

import { useEffect, useRef, useState } from "react";
import SharedPreview, { classifyMessage, previewText } from "@/features/chat/SharedPreview";

export const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];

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
  onOpenMedia: (url: string) => void;
}

type Popup = null | { kind: "emoji" | "more"; top: number; left: number };

const Icon = ({ d }: { d: string }) => (
  <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} /></svg>
);

export default function MessageBubble({ message, isMe, myId, replyTo, reactions, isLastMine, onReact, onReply, onForward, onUnsend, onOpenMedia }: Props) {
  const [tapped, setTapped] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const [copied, setCopied] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const shared = classifyMessage(message.content).kind;

  useEffect(() => {
    if (!popup) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(`[data-msg-popup="${message.id}"]`)) setPopup(null); };
    const closeScroll = () => setPopup(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", closeScroll, true);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); window.removeEventListener("scroll", closeScroll, true); };
  }, [popup, message.id]);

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

  const copy = async () => {
    try { await navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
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
  const showBar = tapped; // phones: tap the message to reveal the three actions

  // Exactly three quick actions: emoji, forward, more
  const actions = (
    <div className={`absolute top-1/2 -translate-y-1/2 ${isMe ? "right-full pr-1.5" : "left-full pl-1.5"} flex items-center gap-0.5 text-gray-500 dark:text-gray-400 transition-opacity ${showBar ? "opacity-100 visible" : "opacity-0 invisible md:group-hover/msg:opacity-100 md:group-hover/msg:visible"}`}>
      <button onClick={(e) => openPopup("emoji", e)} aria-label="React" title="React" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors">
        <Icon d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </button>
      <button onClick={(e) => { e.stopPropagation(); onForward(); }} aria-label="Forward" title="Forward" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors">
        <Icon d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
      </button>
      <button onClick={(e) => openPopup("more", e)} aria-label="More" title="More" className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors">
        <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
      </button>
    </div>
  );

  return (
    <div className={`group flex flex-col ${isMe ? "items-end" : "items-start"}`}>
      {replyTo && (
        <div className="max-w-[75%] md:max-w-[55%] mb-[-8px] px-3.5 pt-2 pb-3.5 rounded-[18px] text-xs bg-gray-200/70 dark:bg-[#1c1c1c] text-gray-600 dark:text-gray-400 truncate">
          Replying to: {previewText(replyTo.content)}
        </div>
      )}

      <div ref={rowRef} className="group/msg relative max-w-[84%] md:max-w-[62%]">
        <div onClick={() => setTapped((v) => !v)} className={`cursor-pointer ${shared ? "" : `px-4 py-2.5 rounded-[22px] break-words [overflow-wrap:anywhere] select-text ${bubble}`}`}>
          {shared ? <SharedPreview content={message.content} onOpenMedia={onOpenMedia} /> : <p className="whitespace-pre-wrap text-[15px] leading-snug">{message.content}</p>}
        </div>
        {actions}
      </div>

      {popup?.kind === "emoji" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left }} className="fixed z-[140] flex gap-1 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-700 shadow-xl anim-pop">
          {QUICK_REACTIONS.map((e) => (
            <button key={e} onClick={() => { onReact(e); setPopup(null); setTapped(false); }} className="text-xl hover:scale-125 active:scale-95 transition-transform">{e}</button>
          ))}
        </div>
      )}

      {popup?.kind === "more" && (
        <div data-msg-popup={message.id} style={{ top: popup.top, left: popup.left, width: 224 }} className="fixed z-[140] bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl py-1 anim-pop">
          <p className="px-4 py-2.5 text-xs text-gray-500 border-b border-gray-100 dark:border-gray-700">{time}</p>
          <button onClick={() => { setPopup(null); onReply(); }} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-[#333]">Reply<Icon d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></button>
          <button onClick={copy} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-[#333]">Copy<Icon d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></button>
          {isMe && <button onClick={() => { setPopup(null); onUnsend(); }} className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">Unsend<Icon d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></button>}
        </div>
      )}

      {Object.keys(grouped).length > 0 && (
        <div className={`flex gap-1 mt-0.5 ${isMe ? "justify-end" : ""}`}>
          {Object.entries(grouped).map(([emoji, g]) => (
            <button key={emoji} onClick={() => onReact(emoji)} className={`px-1.5 py-0.5 rounded-full text-xs border ${g.mine ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700" : "bg-white dark:bg-[#262626] border-gray-200 dark:border-gray-700"}`}>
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

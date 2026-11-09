"use client";

import { useMemo, useState } from "react";
import SharedPreview, { classifyMessage } from "@/features/chat/SharedPreview";

type Tab = "media" | "posts" | "products" | "links" | "files";
const URL_PATTERN = /https?:\/\/[^\s]+/g;

interface Props {
  messages: any[];
  onOpenMedia: (url: string) => void;
  onOpenItems?: (items: { url: string; kind: "image" | "video" | "audio" | "file" }[], index: number) => void;
}

// Everything that was shared in a conversation, grouped like Instagram's media, links and files view
export default function SharedHistory({ messages, onOpenMedia, onOpenItems }: Props) {
  const [tab, setTab] = useState<Tab>("media");

  const groups = useMemo(() => {
    const media: { url: string; kind: "image" | "video" }[] = [];
    const files: { id: string; name: string; url: string }[] = [];
    const posts: any[] = [];
    const products: any[] = [];
    const links: { id: string; url: string; at: string }[] = [];
    // Newest first
    for (const m of [...messages].reverse()) {
      // Secret (view once or timer) media never shows in the history
      if (m.attachments?.length) {
        if (m.view_mode && m.view_mode !== "keep") continue;
        m.attachments.forEach((a: any, i: number) => {
          if (a.kind === "image" || a.kind === "video") media.push({ url: a.url, kind: a.kind });
          else files.push({ id: `${m.id}-${i}`, name: a.kind === "audio" ? "Voice note" : a.name || "File", url: a.url });
        });
        continue;
      }
      const { kind } = classifyMessage(m.content);
      if (kind === "image" || kind === "video") media.push({ url: m.content, kind });
      else if (kind === "post") posts.push(m);
      else if (kind === "product" || kind === "store") products.push(m);
      else (m.content.match(URL_PATTERN) || []).forEach((url: string, i: number) => links.push({ id: `${m.id}-${i}`, url, at: m.created_at }));
    }
    return { media, posts, products, links, files };
  }, [messages]);

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "media", label: "Media", count: groups.media.length },
    { key: "posts", label: "Posts", count: groups.posts.length },
    { key: "products", label: "Products", count: groups.products.length },
    { key: "links", label: "Links", count: groups.links.length },
    { key: "files", label: "Files", count: groups.files.length },
  ];

  const empty = (text: string) => <p className="text-center text-sm text-gray-500 py-8">{text}</p>;

  return (
    <div>
      <div className="flex border-b border-gray-200 dark:border-gray-800 mb-3 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`flex-1 px-2 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${tab === t.key ? "border-black dark:border-white" : "border-transparent text-gray-500"}`}>
            {t.label}{t.count > 0 && <span className="ml-1 text-xs opacity-60">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === "media" && (groups.media.length === 0 ? empty("No photos or videos shared yet.") : (
        <div className="grid grid-cols-3 gap-1">
          {groups.media.map((m, i) => (
            <button key={m.url} onClick={() => (onOpenItems ? onOpenItems(groups.media, i) : onOpenMedia(m.url))} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
              {m.kind === "video" ? <><video src={m.url} muted playsInline preload="metadata" className="w-full h-full object-cover" /><span className="absolute inset-0 flex items-center justify-center"><span className="w-9 h-9 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-4 h-4 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span></> : <img src={m.url} alt="" loading="lazy" className="w-full h-full object-cover" />}
            </button>
          ))}
        </div>
      ))}

      {tab === "posts" && (groups.posts.length === 0 ? empty("No posts shared yet.") : (
        <div className="grid grid-cols-2 gap-2">{groups.posts.map((m) => <SharedPreview key={m.id} content={m.content} fluid />)}</div>
      ))}

      {tab === "products" && (groups.products.length === 0 ? empty("No products or stores shared yet.") : (
        <div className="space-y-2">{groups.products.map((m) => <SharedPreview key={m.id} content={m.content} fluid />)}</div>
      ))}

      {tab === "files" && (groups.files.length === 0 ? empty("No files or voice notes shared yet.") : (
        <div className="space-y-2">{groups.files.map((f) => <a key={f.id} href={f.url} target="_blank" rel="noopener noreferrer" className="block px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-[#16181C]"><p className="text-sm font-semibold truncate">{f.name}</p></a>)}</div>
      ))}

      {tab === "links" && (groups.links.length === 0 ? empty("No links shared yet.") : (
        <div className="space-y-2">
          {groups.links.map((l) => {
            let host = l.url;
            try { host = new URL(l.url).hostname; } catch { /* keep raw */ }
            return (
              <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="block px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-[#16181C] transition-colors">
                <p className="text-sm font-semibold truncate">{host}</p>
                <p className="text-xs text-blue-500 truncate">{l.url}</p>
              </a>
            );
          })}
        </div>
      ))}
    </div>
  );
}

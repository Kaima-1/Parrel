"use client";

import { useMemo, useState } from "react";
import SharedPreview, { classifyMessage } from "@/features/chat/SharedPreview";
import { isVideoUrl } from "@/lib/social";

type Tab = "media" | "posts" | "products" | "links";
const URL_PATTERN = /https?:\/\/[^\s]+/g;

interface Props {
  messages: any[];
  onOpenMedia: (url: string) => void;
}

// Everything that was shared in a conversation, grouped like Instagram's media, links and files view
export default function SharedHistory({ messages, onOpenMedia }: Props) {
  const [tab, setTab] = useState<Tab>("media");

  const groups = useMemo(() => {
    const media: any[] = [];
    const posts: any[] = [];
    const products: any[] = [];
    const links: { id: string; url: string; at: string }[] = [];
    // Newest first
    for (const m of [...messages].reverse()) {
      const { kind } = classifyMessage(m.content);
      if (kind === "image" || kind === "video") media.push(m);
      else if (kind === "post") posts.push(m);
      else if (kind === "product" || kind === "store") products.push(m);
      else (m.content.match(URL_PATTERN) || []).forEach((url: string, i: number) => links.push({ id: `${m.id}-${i}`, url, at: m.created_at }));
    }
    return { media, posts, products, links };
  }, [messages]);

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "media", label: "Media", count: groups.media.length },
    { key: "posts", label: "Posts", count: groups.posts.length },
    { key: "products", label: "Products", count: groups.products.length },
    { key: "links", label: "Links", count: groups.links.length },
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
          {groups.media.map((m) => (
            <button key={m.id} onClick={() => !isVideoUrl(m.content) && onOpenMedia(m.content)} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
              {isVideoUrl(m.content) ? <video src={m.content} muted playsInline controls className="w-full h-full object-cover" /> : <img src={m.content} alt="" loading="lazy" className="w-full h-full object-cover" />}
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

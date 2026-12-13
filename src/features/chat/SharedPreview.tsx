"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ProductImage from "@/components/ui/ProductImage";
import Stars from "@/components/ui/Stars";
import Avatar from "@/components/ui/Avatar";
import { formatPrice } from "@/lib/format";
import { isVideoUrl } from "@/lib/social";

import CachedImage from "@/components/ui/CachedImage";
const IMAGE_URL = /\.(png|jpe?g|gif|webp|avif|heic)(\?.*)?$/i;
const POST_PATH = /^\/post\/([0-9a-f-]{36})$/i;
const PRODUCT_PATH = /^\/product\/([0-9a-f-]{36})$/i;
const STORE_PATH = /^\/store\/([a-z0-9_.-]+)$/i;

export type SharedKind = "image" | "video" | "post" | "product" | "store" | null;

/**
 * Tells what a message is: an uploaded photo or video, or a link to a post, product or store.
 * A link to a post, product or store may carry a short note under it (the link, a new line, then the note).
 */
export function classifyMessage(content: string): { kind: SharedKind; id?: string; url?: string; note?: string } {
  const raw = (content || "").trim();
  let text = raw;
  let note: string | undefined;
  const nl = raw.indexOf("\n");
  if (nl > 0) {
    // New format: the link first, then the note under it. Older messages have the note first and the link on the last line.
    const head = raw.slice(0, nl).trim();
    const tail = raw.slice(nl + 1).trim();
    const last = raw.slice(raw.lastIndexOf("\n") + 1).trim();
    if (/^https?:\/\//i.test(head) && !/\s/.test(head)) { text = head; note = tail || undefined; }
    else if (/^https?:\/\//i.test(last) && !/\s/.test(last)) { note = raw.slice(0, raw.lastIndexOf("\n")).trim(); text = last; }
  }
  if (!/^https?:\/\//i.test(text) || /\s/.test(text)) return { kind: null };
  if (isVideoUrl(text)) return note ? { kind: null } : { kind: "video", url: text };
  if (IMAGE_URL.test(text) || text.includes("/storage/v1/object/public/")) return note ? { kind: null } : { kind: "image", url: text };
  try {
    const path = new URL(text).pathname;
    const post = path.match(POST_PATH);
    if (post) return { kind: "post", id: post[1], url: path, note };
    const product = path.match(PRODUCT_PATH);
    if (product) return { kind: "product", id: product[1], url: path, note };
    const store = path.match(STORE_PATH);
    if (store) return { kind: "store", id: store[1], url: path, note };
  } catch {
    /* not a valid URL */
  }
  return { kind: null };
}

/** Short text for the chat list and reply bars, aware of attachments, voice notes and secret media */
export function previewMessage(m: any): string {
  const atts: any[] = m?.attachments || [];
  if (atts.length > 0) {
    const first = atts[0];
    if (m.view_mode === "once") return first.kind === "video" ? "Video · View once" : "Photo · View once";
    if (m.view_mode === "timer") return first.kind === "video" ? "Video · Timer" : "Photo · Timer";
    if (first.kind === "audio") return "Voice note";
    if (first.kind === "file") return atts.length > 1 ? `${atts.length} files` : first.name || "File";
    const media = atts.filter((a) => a.kind === "image" || a.kind === "video");
    if (media.length > 1) return `${media.length} photos and videos`;
    return first.kind === "video" ? "Sent a video" : "Sent a photo";
  }
  return previewText(m?.content || "");
}

export function previewText(content: string): string {
  const { kind, note } = classifyMessage(content);
  if (note) return note;
  if (kind === "image") return "Sent a photo";
  if (kind === "video") return "Sent a video";
  if (kind === "post") return "Shared a post";
  if (kind === "product") return "Shared a product";
  if (kind === "store") return "Shared a store";
  return content;
}

// Remember what we already looked up so scrolling a long chat stays cheap
const cache = new Map<string, any>();

export function useLookup(kind: SharedKind, id?: string) {
  const supabase = createClient();
  const key = `${kind}:${id}`;
  const [data, setData] = useState<any>(cache.get(key) ?? null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!kind || !id || cache.has(key)) return;
    let cancelled = false;
    (async () => {
      const query =
        kind === "post" ? supabase.from("posts").select("id, content, image_urls, image_url, profiles ( username, avatar_url )").eq("id", id).maybeSingle()
        : kind === "product" ? supabase.from("products").select("*").eq("id", id).maybeSingle()
        : supabase.from("stores").select("*").eq("handle", id).maybeSingle();
      const { data: row } = await query;
      if (cancelled) return;
      if (row) { cache.set(key, row); setData(row); } else setMissing(true);
    })();
    return () => { cancelled = true; };
  }, [kind, id, key, supabase]);

  return { data, missing };
}

interface Props {
  content: string;
  isMe?: boolean;
  /** Fill the width of the parent (used in the shared history grid) */
  fluid?: boolean;
  onOpenMedia?: (url: string, kind?: "image" | "video") => void;
  /** Opens the full-screen post media preview with the engagement dock instead of the in-chat attachment viewer */
  onOpenPost?: (postId: string) => void;
}

/** Renders a thumbnail for shared media, posts, products and stores. Returns null for plain text. */
export default function SharedPreview({ content, fluid = false, onOpenMedia, onOpenPost }: Props) {
  const info = classifyMessage(content);
  const { data, missing } = useLookup(info.kind, info.id);

  const radius = "rounded-[22px]";
  const frame = `block ${radius} overflow-hidden border border-black/10 dark:border-white/10 bg-white dark:bg-[#16146A] text-gray-900 dark:text-gray-100 shadow-sm`;
  const width = fluid ? "w-full" : "w-[250px] max-w-full";
  const muted = "text-gray-500 dark:text-gray-400";
  const gone = (what: string) => <div className={`${frame} ${width} px-4 py-3 text-xs italic ${muted}`}>This {what} is no longer available.</div>;

  if (info.kind === "image") {
    return (
      <button onClick={() => onOpenMedia?.(info.url!)} className={`block ${radius} overflow-hidden border border-black/10 dark:border-white/10 max-w-[260px] bg-gray-100 dark:bg-gray-800`}>
        <span className="block relative aspect-[4/5] w-[250px] max-w-full"><CachedImage src={info.url} alt="Shared photo" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" /></span>
      </button>
    );
  }
  if (info.kind === "video") {
    return <button onClick={() => onOpenMedia?.(info.url!)} className={`relative block ${radius} overflow-hidden bg-black border border-black/10 dark:border-white/10 aspect-[4/5] w-[250px] max-w-full`}><video src={`${info.url}#t=0.1`} preload="metadata" muted playsInline className="absolute inset-0 w-full h-full object-cover" /><span className="absolute inset-0 flex items-center justify-center"><span className="w-12 h-12 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span></button>;
  }

  if (info.kind === "post") {
    if (missing) return gone("post");
    const img = data?.image_urls?.[0] || data?.image_url;
    const author = Array.isArray(data?.profiles) ? data.profiles[0] : data?.profiles;
    const username = author?.username || "Post";
    if (fluid) {
      const thumb = img ? (isVideoUrl(img) ? <video src={img} muted playsInline className="absolute inset-0 w-full h-full object-cover" /> : <CachedImage src={img} alt="" loading="lazy" className="w-full h-full object-cover" />) : null;
      const placeholder = !img && (
        <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <svg className="w-6 h-6 text-gray-300 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v4a2 2 0 002 2h12a2 2 0 002-2v-4M16 14V10a4 4 0 00-8 0v4" /></svg>
        </div>
      );

      if (onOpenPost) {
        return (
          <button onClick={() => onOpenPost(info.id!)} className={`${frame} ${width} flex items-center gap-3 p-2.5 text-left`}>
            <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0">
              {thumb || placeholder}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-blue-500">POST</p>
              <p className="text-sm font-bold truncate">{username ? `@${username}: ${data?.content || ""}` : data?.content || ""}</p>
            </div>
          </button>
        );
      }
      if (img) {
        return (
          <button onClick={() => onOpenMedia?.(img, isVideoUrl(img) ? "video" : "image")} className={`${frame} ${width} flex items-center gap-3 p-2.5 text-left`}>
            <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0">
              {thumb || placeholder}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-blue-500">POST</p>
              <p className="text-sm font-bold truncate">{username ? `@${username}: ${data?.content || ""}` : data?.content || ""}</p>
            </div>
          </button>
        );
      }
      return (
        <Link href={info.url!} className={`${frame} ${width} flex items-center gap-3 p-2.5 text-left`}>
          <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0">
            {placeholder}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-blue-500">POST</p>
            <p className="text-sm font-bold truncate">{username ? `@${username}: ${data?.content || ""}` : data?.content || ""}</p>
          </div>
        </Link>
      );
    }
    const card = (
      <>
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Avatar url={author?.avatar_url} name={author?.username} size={24} />
          <span className="text-sm font-bold truncate">{author?.username ? `@${author.username}` : "Post"}</span>
        </div>
        {img ? (
          isVideoUrl(img) ? <video src={img} muted playsInline className="w-full aspect-square object-cover" /> : <CachedImage src={img} alt="" loading="lazy" className="w-full aspect-square object-cover" />
        ) : (
          <div className="mx-3 mb-1 p-3 rounded-xl bg-gray-50 dark:bg-[#0A084B]"><p className="text-sm line-clamp-5 break-words">{data?.content || "Loading..."}</p></div>
        )}
        <div className={img && data?.content ? "px-3 py-2.5" : "hidden"}>
          {img && data?.content && <p className="text-xs line-clamp-2 break-words">{data.content}</p>}
        </div>
      </>
    );
    if (img) {
      if (onOpenPost) return <button onClick={() => onOpenPost(info.id!)} className={`${frame} ${width} text-left`}>{card}</button>;
      return <button onClick={() => onOpenMedia?.(img, isVideoUrl(img) ? "video" : "image")} className={`${frame} ${width} text-left`}>{card}</button>;
    }
    return <Link href={info.url!} className={`${frame} ${width}`}>{card}</Link>;
  }

  if (info.kind === "product") {
    if (missing) return gone("product");
    return (
      <Link href={info.url!} className={`${frame} ${width} flex items-center gap-3 p-2.5 text-left`}>
        <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800"><ProductImage product={data} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold truncate">{data?.title || "Product"}</p>
          {data?.rating_count > 0 && <div className="flex items-center gap-1 mt-0.5"><Stars value={Number(data.rating_avg)} size={11} /><span className={`text-[11px] ${muted}`}>({data.rating_count})</span></div>}
          <p className="text-sm font-black mt-0.5">{data ? formatPrice(data.price) : ""}</p>
          <p className="text-[11px] font-semibold text-blue-500">View product</p>
        </div>
      </Link>
    );
  }

  if (info.kind === "store") {
    if (missing) return gone("store");
    return (
      <Link href={info.url!} className={`${frame} ${width} flex items-center gap-3 p-2.5 text-left`}>
        <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800 flex items-center justify-center font-bold text-gray-400">{data?.logo_url ? <CachedImage src={data.logo_url} alt="" className="w-full h-full object-cover" /> : data?.name?.charAt(0)}</div>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold truncate">{data?.name || "Store"}</p><p className="text-[11px] font-semibold text-blue-500">Visit store</p></div>
      </Link>
    );
  }

  return null;
}

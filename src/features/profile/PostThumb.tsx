"use client";

import Avatar from "@/components/ui/Avatar";
import { formatPrice } from "@/lib/format";
import { isVideoUrl, PostCounts } from "@/lib/social";
import Link from "next/link";
import ProductImage from "@/components/ui/ProductImage";

import CachedImage from "@/components/ui/CachedImage";
const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

// Sizes below use container units (cqw = 1 percent of the tile width), so every element scales with the tile
const TILE = { containerType: "inline-size" } as React.CSSProperties;
const lines = (n: number): React.CSSProperties => ({ display: "-webkit-box", WebkitLineClamp: n, WebkitBoxOrient: "vertical", overflow: "hidden" });
const bodySize = (t: string) => (t.length <= 30 ? { size: "11cqw", clamp: 4, weight: 800 } : t.length <= 80 ? { size: "8.5cqw", clamp: 5, weight: 700 } : { size: "7cqw", clamp: 6, weight: 500 });

const TileAvatar = ({ url, name, px }: { url?: string | null; name?: string | null; px: string }) => (
  <span className="rounded-full overflow-hidden shrink-0 bg-gray-200 dark:bg-gray-700 flex items-center justify-center font-bold uppercase text-gray-500" style={{ width: px, height: px, fontSize: `calc(${px} * 0.45)` }}>
    {url ? <CachedImage src={url} alt="" className="w-full h-full object-cover" /> : name?.charAt(0)}
  </span>
);

const TileCounts = ({ counts }: { counts?: PostCounts }) => (
  <div className="flex items-center text-gray-500 dark:text-gray-400 font-bold" style={{ gap: "4cqw", fontSize: "5.6cqw" }}>
    {[["h", counts?.likes], ["c", counts?.comments], ["r", counts?.reposts]].map(([k, n]) => (
      <span key={k as string} className="flex items-center" style={{ gap: "1.5cqw" }}>
        <span style={{ width: "6cqw", height: "6cqw", display: "inline-flex" }}>
          {k === "h" ? <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
          : k === "c" ? <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full"><path d="M21 11.5a8.4 8.4 0 01-9 8.5 9.9 9.9 0 01-3.3-.6L3 21l1.7-5.1A8.4 8.4 0 013 11.5C3 6.8 7 3 12 3s9 3.8 9 8.5z" /></svg>
          : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>}
        </span>
        {n ?? 0}
      </span>
    ))}
  </div>
);

const Heart = () => <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>;
const Bubble = () => <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 01-9 8.5 9.9 9.9 0 01-3.3-.6L3 21l1.7-5.1A8.4 8.4 0 013 11.5C3 6.8 7 3 12 3s9 3.8 9 8.5z" /></svg>;
const Repeat = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;

const MediaBadge = ({ count, video }: { count: number; video: boolean }) =>
  count > 1 || video ? (
    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-sm">
      {video ? (
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h10a2 2 0 012 2v10a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2zM4 15V5a2 2 0 012-2h10" /></svg>
      )}
    </span>
  ) : null;

const CountsRow = ({ counts, className = "" }: { counts?: PostCounts; className?: string }) => (
  <div className={`flex items-center gap-3 text-xs font-semibold ${className}`}>
    <span className="flex items-center gap-1"><Heart />{counts?.likes ?? 0}</span>
    <span className="flex items-center gap-1"><Bubble />{counts?.comments ?? 0}</span>
    <span className="flex items-center gap-1"><Repeat />{counts?.reposts ?? 0}</span>
  </div>
);

interface ThumbProps {
  post: any;
  counts?: PostCounts;
  caption?: string | null;
  onOpen: () => void;
}

/**
 * Thumbnail for a post. Media posts show the first photo and reveal likes and comments on hover.
 * Text posts show a compressed version of the post: picture, username, text and engagement.
 */
export function PostThumb({ post, counts, caption, onOpen }: ThumbProps) {
  const images: string[] = post.image_urls?.length ? post.image_urls : post.image_url ? [post.image_url] : [];
  const first = images[0];
  const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;

  // Text posts have no picture, so they get a dark tile with a "no image" icon, the same size as every photo tile
  if (!first) {
    return (
      <button onClick={onOpen} aria-label={`Text post by ${author?.username || "user"}`} className="group relative block w-full aspect-[3/4] overflow-hidden bg-[#0A084B] dark:bg-[#0A084B]">
        <span className="absolute inset-0 flex items-center justify-center text-white/35">
          <svg className="w-1/3 h-1/3 min-w-[28px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.4} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /><path strokeLinecap="round" strokeWidth={1.6} d="M3 3l18 18" /></svg>
        </span>
        <div className="hidden md:flex absolute inset-0 items-center justify-center gap-5 bg-black/45 text-white text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="flex items-center gap-1.5"><Heart />{counts?.likes ?? 0}</span>
          <span className="flex items-center gap-1.5"><Bubble />{counts?.comments ?? 0}</span>
        </div>
        {caption && <div className="absolute left-1.5 bottom-1.5 right-1.5 text-left"><p className="inline-block max-w-full px-2 py-1 rounded-lg bg-black/75 text-white text-[11px] md:text-xs font-semibold leading-snug truncate">{short(caption, 36)}</p></div>}
      </button>
    );
  }

  return (
    <button onClick={onOpen} className="group relative block w-full aspect-[3/4] overflow-hidden bg-gray-100 dark:bg-[#0A084B]">
      {isVideoUrl(first) ? <video src={first} muted playsInline className="w-full h-full object-cover" /> : <CachedImage src={first} alt="" loading="lazy" className="w-full h-full object-cover" />}
      <MediaBadge count={images.length} video={isVideoUrl(first)} />
      {/* Hover: likes and comments */}
      <div className="hidden md:flex absolute inset-0 items-center justify-center gap-5 bg-black/45 text-white text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="flex items-center gap-1.5"><Heart />{counts?.likes ?? 0}</span>
        <span className="flex items-center gap-1.5"><Bubble />{counts?.comments ?? 0}</span>
      </div>
      {caption && (
        <div className="absolute left-1.5 bottom-1.5 right-1.5 text-left">
          <p className="inline-block max-w-full px-2 py-1 rounded-lg bg-black/75 text-white text-[11px] md:text-xs font-semibold leading-snug truncate backdrop-blur-sm">{short(caption, 36)}</p>
        </div>
      )}
    </button>
  );
}

/** Portrait thumbnail for a saved product, with its price. */
export function ProductThumb({ product }: { product: any }) {
  return (
    <Link href={`/product/${product.id}`} className="group relative block w-full aspect-[3/4] overflow-hidden bg-gray-100 dark:bg-[#0A084B]">
      <ProductImage product={product} className="group-hover:scale-105 transition-transform duration-500" />
      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
        <span className="px-2 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold truncate backdrop-blur-sm">{product.title}</span>
        <span className="px-2 py-1 rounded-lg bg-white/90 text-black text-xs font-bold shrink-0">{formatPrice(product.price)}</span>
      </div>
    </Link>
  );
}

/** Repost tile for text posts: who reposted, their comment, then the original with its counts, all inside one complete card. */
export function RetweetTile({ post, counts, caption, reposterName, onOpen }: { post: any; counts?: PostCounts; caption?: string | null; reposterName: string; onOpen: () => void }) {
  const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
  const text = (post.content || "").trim();
  return (
    <button onClick={onOpen} style={TILE} className="relative w-full min-w-0 aspect-square rounded-lg md:rounded-xl overflow-hidden text-left bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-[#16146A] active:scale-[0.98] transition flex flex-col">
      <div className="flex-1 min-h-0 min-w-0 flex flex-col" style={{ padding: "5cqw", gap: "3cqw" }}>
        <div className="flex items-center min-w-0 font-bold" style={{ gap: "2.5cqw", fontSize: "6cqw" }}>
          <span className="rounded-full bg-green-500/15 text-green-600 flex items-center justify-center shrink-0" style={{ width: "11cqw", height: "11cqw", padding: "2cqw" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          </span>
          <span className="truncate">@{reposterName}</span>
        </div>
        {caption && <p className="font-bold break-words min-w-0" style={{ ...lines(2), fontSize: "6.6cqw", lineHeight: 1.2 }}>{short(caption, 60)}</p>}
        <div className="flex-1 min-h-0 min-w-0 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex flex-col overflow-hidden" style={{ padding: "4cqw", gap: "2cqw" }}>
          <div className="flex items-center min-w-0" style={{ gap: "2cqw" }}>
            <TileAvatar url={author?.avatar_url} name={author?.username} px="9cqw" />
            <span className="font-bold truncate" style={{ fontSize: "5.4cqw" }}>@{author?.username}</span>
          </div>
          <p className="flex-1 min-h-0 break-words text-gray-800 dark:text-gray-200" style={{ ...lines(text.length <= 40 ? 3 : 4), fontSize: text.length <= 40 ? "7.5cqw" : "5.8cqw", fontWeight: text.length <= 40 ? 700 : 500, lineHeight: 1.22 }}>{text}</p>
        </div>
        <TileCounts counts={counts} />
      </div>
    </button>
  );
}

const ago = (iso?: string) => {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const Stat = ({ path, n, label }: { path: string; n?: number; label: string }) => (
  <span className="flex items-center gap-1.5 min-w-[44px]" aria-label={`${n ?? 0} ${label}`}>
    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={path} /></svg>
    <span>{n ?? 0}</span>
  </span>
);

/**
 * A text post laid out like a timeline post on Twitter: picture on the left, name, handle and time on one line,
 * the full text, then replies, reposts and likes along the bottom. Used for the Tweets tab on a profile.
 */
export function TweetRow({ post, counts, caption, reposterName, onOpen }: { post: any; counts?: PostCounts; caption?: string | null; reposterName?: string; onOpen: () => void }) {
  const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
  const text = (post.content || "").trim();
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      className="flex gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03] active:bg-gray-100 dark:active:bg-white/[0.06] transition-colors"
    >
      <Avatar url={author?.avatar_url} name={author?.username} size={40} />
      <div className="min-w-0 flex-1">
        {reposterName && (
          <p className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-gray-500">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            @{reposterName} reposted
          </p>
        )}
        <div className="flex items-baseline gap-1.5 min-w-0 text-[15px]">
          <span className="font-bold truncate">{author?.display_name || author?.username}</span>
          <span className="text-gray-500 truncate">@{author?.username}</span>
          <span className="text-gray-500 shrink-0">· {ago(post.created_at)}</span>
        </div>
        {caption && <p className="mt-1 text-[15px] leading-snug whitespace-pre-wrap break-words">{caption}</p>}
        <p className={`mt-0.5 text-[15px] leading-snug whitespace-pre-wrap break-words ${caption ? "mt-2 p-3 rounded-2xl border border-gray-200 dark:border-gray-800" : ""}`}>{text}</p>
        <div className="mt-2.5 flex items-center justify-between max-w-[340px] text-[13px] text-gray-500">
          <Stat label="replies" n={counts?.comments} path="M21 11.5a8.4 8.4 0 01-9 8.5 9.9 9.9 0 01-3.3-.6L3 21l1.7-5.1A8.4 8.4 0 013 11.5C3 6.8 7 3 12 3s9 3.8 9 8.5z" />
          <Stat label="reposts" n={counts?.reposts} path="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          <Stat label="likes" n={counts?.likes} path="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </div>
      </div>
    </article>
  );
}

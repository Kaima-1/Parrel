"use client";

import Avatar from "@/components/ui/Avatar";
import { formatPrice } from "@/lib/format";
import { isVideoUrl, PostCounts } from "@/lib/social";
import Link from "next/link";
import ProductImage from "@/components/ui/ProductImage";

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

  if (!first) {
    return (
      <button onClick={onOpen} className="relative w-full aspect-square rounded-lg md:rounded-xl overflow-hidden text-left bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 p-1.5 md:p-2.5 flex flex-col hover:bg-gray-50 dark:hover:bg-[#1a1d22] transition-colors">
        <div className="flex items-center gap-1 md:gap-1.5 min-w-0">
          <Avatar url={author?.avatar_url} name={author?.username} size={18} />
          <span className="text-[10px] md:text-xs font-bold truncate">@{author?.username}</span>
        </div>
        <p className="flex-1 mt-1 md:mt-1.5 text-[11px] md:text-[13px] leading-snug text-gray-800 dark:text-gray-200 line-clamp-4 md:line-clamp-5 break-words overflow-hidden">{post.content}</p>
        {caption && <p className="mt-0.5 mb-1 inline-block max-w-full px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] md:text-[11px] font-semibold line-clamp-1 break-words">{caption}</p>}
        <CountsRow counts={counts} className="text-gray-500 dark:text-gray-400 !text-[10px] md:!text-xs" />
      </button>
    );
  }

  return (
    <button onClick={onOpen} className="group relative block w-full aspect-square rounded-lg md:rounded-xl overflow-hidden bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800">
      {isVideoUrl(first) ? <video src={first} muted playsInline className="w-full h-full object-cover" /> : <img src={first} alt="" loading="lazy" className="w-full h-full object-cover" />}
      <MediaBadge count={images.length} video={isVideoUrl(first)} />
      {/* Hover: likes and comments */}
      <div className="hidden md:flex absolute inset-0 items-center justify-center gap-5 bg-black/45 text-white text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="flex items-center gap-1.5"><Heart />{counts?.likes ?? 0}</span>
        <span className="flex items-center gap-1.5"><Bubble />{counts?.comments ?? 0}</span>
      </div>
      {caption && (
        <div className="absolute inset-x-1.5 bottom-1.5">
          <p className="inline-block max-w-full px-2 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold leading-snug line-clamp-2 break-words backdrop-blur-sm">{caption}</p>
        </div>
      )}
    </button>
  );
}

/** Square thumbnail for a saved product, with its price. */
export function ProductThumb({ product }: { product: any }) {
  return (
    <Link href={`/product/${product.id}`} className="group relative block w-full aspect-square rounded-lg md:rounded-xl overflow-hidden bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800">
      <ProductImage product={product} className="group-hover:scale-105 transition-transform duration-500" />
      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
        <span className="px-2 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold truncate backdrop-blur-sm">{product.title}</span>
        <span className="px-2 py-1 rounded-lg bg-white/90 text-black text-xs font-bold shrink-0">{formatPrice(product.price)}</span>
      </div>
    </Link>
  );
}

/** Old style repost tile for text posts: who reposted, their comment and the original with its counts, sized like every other thumbnail. */
export function RetweetTile({ post, counts, caption, reposterName, onOpen }: { post: any; counts?: PostCounts; caption?: string | null; reposterName: string; onOpen: () => void }) {
  const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
  return (
    <button onClick={onOpen} className="relative w-full aspect-square rounded-lg md:rounded-xl overflow-hidden text-left bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 p-1.5 md:p-2.5 flex flex-col gap-1 hover:bg-gray-50 dark:hover:bg-[#1a1d22] transition-colors">
      <div className="flex items-center gap-1 text-[10px] md:text-xs font-semibold text-gray-500 min-w-0">
        <span className="text-green-500 shrink-0"><Repeat /></span>
        <span className="truncate">{reposterName} reposted</span>
      </div>
      {caption && <p className="text-[11px] md:text-sm font-semibold leading-snug line-clamp-2 break-words">{caption}</p>}
      <div className="flex-1 min-h-0 border border-gray-200 dark:border-gray-700 rounded-lg p-1.5 md:p-2 flex flex-col overflow-hidden">
        <div className="flex items-center gap-1 min-w-0">
          <Avatar url={author?.avatar_url} name={author?.username} size={16} />
          <span className="text-[10px] md:text-xs font-bold truncate">@{author?.username}</span>
        </div>
        <p className="flex-1 mt-0.5 text-[10px] md:text-[13px] leading-snug text-gray-700 dark:text-gray-300 line-clamp-3 md:line-clamp-4 break-words overflow-hidden">{post.content}</p>
        <CountsRow counts={counts} className="text-gray-500 dark:text-gray-400 !text-[10px] md:!text-xs" />
      </div>
    </button>
  );
}

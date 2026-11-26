"use client";
import LoadingGate from "@/components/ui/LoadingGate";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import PostCard from "@/features/feed/components/PostCard";
import ProductImage from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/format";
import { hydratePosts } from "@/lib/social";
import { FeedSkeleton } from "@/components/ui/PageSkeletons";

interface Item { kind: "post" | "product"; post?: any; product?: any; caption?: string | null; at?: string }

interface Props {
  items: Item[];
  me: { id: string };
  followingIds: string[];
  /** Set on the Reposts tab, so each post is labelled with who reposted it */
  reposter?: { id: string; username: string; displayName?: string; avatar?: string | null };
}

const RepeatIcon = () => (
  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
);

/** A saved product, laid out as a row like the rest of the timeline */
function ProductRow({ product }: { product: any }) {
  return (
    <Link href={`/product/${product.id}`} className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-800 active:bg-gray-100 dark:active:bg-white/[0.06] transition-colors">
      <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-gray-100 dark:bg-[#0A084B]"><ProductImage product={product} /></div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-[15px] truncate">{product.title}</p>
        {product.stores?.name && <p className="text-sm text-gray-500 truncate">{product.stores.name}</p>}
      </div>
      <span className="font-bold text-sm shrink-0">{formatPrice(product.price)}</span>
    </Link>
  );
}

/**
 * Profile sections (posts, reposts, saved, tagged) as one timeline of full posts, the way a Twitter profile reads.
 * No thumbnail grid: every post shows its own media, text and actions in place.
 */
export default function ProfileTimeline({ items, me, followingIds, reposter }: Props) {
  const supabase = createClient();
  const [posts, setPosts] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const raw = items.filter((i) => i.kind === "post" && i.post).map((i) => i.post);
    const hydrated = await hydratePosts(supabase, raw);
    setPosts(Object.fromEntries(hydrated.map((p: any) => [p.id, p])));
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [items]);

  if (loading) return <LoadingGate><FeedSkeleton posts={2} /></LoadingGate>;

  return (
    <div className="md:pt-2">
      {items.map((item, i) => {
        if (item.kind === "product") return <ProductRow key={`p-${item.product.id}`} product={item.product} />;
        const post = posts[item.post.id] || item.post;
        const isText = !(post.image_urls?.length || post.image_url);
        const quote = reposter && isText
          ? { reposterId: reposter.id, reposterName: reposter.username, reposterAvatar: reposter.avatar, caption: item.caption, at: item.at }
          : undefined;
        return (
          <div key={`${post.id}-${i}`} className="max-w-[560px] mx-auto bg-[var(--app-bg)] border-b-[8px] border-[color-mix(in_srgb,var(--app-text)_7%,transparent)] md:border md:border-gray-200 md:dark:border-gray-800 md:rounded-2xl md:mb-4 overflow-hidden">
            {!reposter && post.pinned_at && (
              <div className="px-4 pt-3 flex items-center gap-1.5 text-xs font-bold text-gray-500">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M16 3a1 1 0 011 1v1l-1 4 3 3v2h-6v6l-1 1-1-1v-6H5v-2l3-3-1-4V4a1 1 0 011-1h8z" /></svg>Pinned
              </div>
            )}
            {reposter && (
              <div className="px-4 pt-2 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <RepeatIcon /><span className="truncate">{reposter.displayName || reposter.username} reposted</span>
              </div>
            )}
            {reposter && !isText && item.caption && <p className="px-4 pt-1 text-[15px] whitespace-pre-wrap break-words">{item.caption}</p>}
            <PostCard post={post} currentUser={me} onUpdate={load} followingIds={followingIds} quote={quote} bare />
          </div>
        );
      })}
    </div>
  );
}

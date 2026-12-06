"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isVideoUrl } from "@/lib/social";

import CachedImage from "@/components/ui/CachedImage";
/** Posts that feature this product (development guide 3.22). Shows nothing until there is at least one. */
export default function ProductPosts({ productId }: { productId: string }) {
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    let live = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("post_products")
        .select("post_id, verified_purchase, posts ( id, content, image_urls, created_at )")
        .eq("product_id", productId)
        .limit(24);
      if (!live) return;
      const list = (data || [])
        .map((r: any) => { const p = Array.isArray(r.posts) ? r.posts[0] : r.posts; return p ? { ...p, verified: !!r.verified_purchase } : null; })
        .filter(Boolean)
        .sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, 6);
      setPosts(list);
    })();
    return () => { live = false; };
  }, [productId]);

  if (posts.length === 0) return null;
  return (
    <section className="mt-8 px-4 md:px-0" aria-label="Posts featuring this product">
      <h2 className="text-lg font-bold mb-3">Posts featuring this product</h2>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-1.5">
        {posts.map((p) => {
          const first: string | undefined = p.image_urls?.[0];
          return (
            <Link key={p.id} href={`/post/${p.id}`} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-[#0A084B] flex items-center justify-center">
              {first ? (isVideoUrl(first) ? <video src={first} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <CachedImage src={first} alt="" loading="lazy" className="w-full h-full object-cover" />)
                : <span className="p-2 text-xs text-gray-500 line-clamp-4 break-words">{p.content}</span>}
              {p.verified && <span className="absolute left-1 bottom-1 rounded-full bg-green-600 text-white text-[10px] font-bold px-2 py-0.5">Verified purchase</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

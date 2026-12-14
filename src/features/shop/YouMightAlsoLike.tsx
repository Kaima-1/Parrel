"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ProductCard from "@/features/shop/ProductCard";
import ProductGrid from "@/features/shop/ProductGrid";
import { ProductGridSkeleton } from "@/components/ui/PageSkeletons";
import { getCache, setCache } from "@/lib/cache";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";

const SELECT = "*, stores ( name, handle, owner_id ), product_variants ( id, name, price, stock, image_url, sort_order )";

/**
 * Suggestions under the cart. It leans on the categories of what is already in the cart,
 * tops up with the newest and best rated products, and never shows something that is already in the cart.
 */
export default function YouMightAlsoLike({ excludeIds, categories }: { excludeIds: string[]; categories: string[] }) {
  const supabase = useMemo(() => createClient(), []);
  const exKey = excludeIds.slice().sort().join(",");
  const catKey = categories.slice().sort().join(",");
  const cacheKey = `cart:more:${catKey}`;
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useIsoLayoutEffect(() => {
    const c = getCache<any[]>(cacheKey);
    if (c && c.length) { setItems(c); setLoading(false); }
  }, [cacheKey]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const base = () => supabase.from("products").select(SELECT).eq("published", true);
      const picks: any[] = [];
      const cats = catKey ? catKey.split(",") : [];
      if (cats.length) {
        const { data } = await base().in("category", cats).order("rating_count", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(24);
        picks.push(...(data || []));
      }
      if (picks.length < 12) {
        const { data } = await base().order("created_at", { ascending: false }).limit(24);
        const have = new Set(picks.map((p) => p.id));
        picks.push(...(data || []).filter((p: any) => !have.has(p.id)));
      }
      if (!alive) return;
      setCache(cacheKey, picks);
      setItems(picks);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [supabase, catKey, cacheKey]);

  const shown = useMemo(() => {
    const ex = new Set(exKey ? exKey.split(",") : []);
    return items.filter((p) => !ex.has(p.id)).slice(0, 8);
  }, [items, exKey]);

  if (!loading && shown.length === 0) return null;
  return (
    <section className="mt-8" aria-label="You might also like">
      <h2 className="text-lg md:text-xl font-black mb-3">You might also like</h2>
      {loading ? <ProductGridSkeleton count={4} className="md:grid-cols-3 lg:grid-cols-4 md:gap-4" /> : (
        <ProductGrid className="md:grid-cols-3 lg:grid-cols-4 md:gap-4">
          {shown.map((p) => <ProductCard key={p.id} product={p} />)}
        </ProductGrid>
      )}
    </section>
  );
}

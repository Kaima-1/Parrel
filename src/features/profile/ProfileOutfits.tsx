"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import FitMannequin from "@/features/shop/FitMannequin";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import { loadProfileOutfits, type FitRef, type Outfit } from "@/lib/fit";

interface OutfitProduct {
  id: string;
  title: string;
  image: string | null;
  category: string | null;
  price: number;
  variants: { id: string; name: string; price: number; imageUrl: string | null }[];
}

const productImage = (row: any): string | null => {
  const urls = Array.isArray(row?.image_urls) ? row.image_urls.filter((u: unknown) => typeof u === "string") : [];
  return urls[0] || (typeof row?.image_url === "string" ? row.image_url : null);
};

const resolvePreview = (product: OutfitProduct | undefined, variantId: string | null) =>
  product?.variants.find((v) => v.id === variantId) ?? null;

export default function ProfileOutfits({ profileId, isOwn }: { profileId: string; isOwn: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [outfits, setOutfits] = useState<Outfit[] | null>(null);
  const [products, setProducts] = useState<Map<string, OutfitProduct>>(new Map());
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setOutfits(null);
    try {
      const saved = await loadProfileOutfits(supabase, profileId);
      const ids = Array.from(new Set(saved.flatMap((o) => o.items.map((i) => i.productId))));
      let catalog = new Map<string, OutfitProduct>();
      if (ids.length) {
        const { data, error: queryError } = await supabase
          .from("products")
          .select("id, title, image_urls, image_url, category, price, product_variants ( id, name, price, image_url )")
          .in("id", ids);
        if (queryError) throw queryError;
        catalog = new Map(
          (data || []).map((row: any) => [
            row.id,
            {
              id: row.id,
              title: row.title || "Item",
              image: productImage(row),
              category: row.category ?? null,
              price: row.price ?? 0,
              variants: (row.product_variants || [])
                .slice()
                .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map((v: any) => ({ id: v.id, name: v.name || "Standard", price: v.price ?? row.price ?? 0, imageUrl: v.image_url || null })),
            },
          ]),
        );
      }
      setProducts(catalog);
      setOutfits(saved);
    } catch (err) {
      console.error("loadProfileOutfits failed:", err);
      setError("Could not load saved outfits. Check your connection and try again.");
      setOutfits([]);
    }
  }, [profileId, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  if (outfits === null) {
    return (
      <div className="px-4 py-4 md:px-8" aria-label="Loading saved outfits">
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="ui-card overflow-hidden">
              <div className="h-48 animate-pulse bg-black/5 dark:bg-white/10" />
              <div className="space-y-2 p-4">
                <div className="h-4 w-2/3 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-1/2 animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-10 text-center md:px-8">
        <p role="alert" className="text-sm font-semibold text-red-500">{error}</p>
        <button type="button" onClick={load} className="ui-btn-ghost mt-3 h-11 rounded-full px-5 text-sm font-bold press">
          Try again
        </button>
      </div>
    );
  }

  if (!outfits.length) {
    return (
      <div className="px-4 py-12 text-center md:px-8">
        <p className="text-sm font-bold">{isOwn ? "No saved outfits yet." : "No saved outfits to show yet."}</p>
        <p className="mt-1 text-[13px] text-gray-500 dark:text-gray-400">
          {isOwn ? "Build an outfit in Outfit Studio to see it here." : "Only mutual friends can see each other's saved outfits."}
        </p>
        {isOwn && (
          <Link href="/profile/outfits" className="ui-btn mt-4 inline-flex h-11 items-center px-5 text-sm">
            Open Outfit Studio
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="px-4 py-4 md:px-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-gray-500 dark:text-gray-400">
          {outfits.length} saved outfit{outfits.length === 1 ? "" : "s"}
        </p>
        {isOwn && (
          <Link href="/profile/outfits" className="text-[13px] font-bold underline underline-offset-4">
            Open Outfit Studio
          </Link>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {outfits.map((outfit) => {
          const previewItems = outfit.items.map((ref: FitRef) => {
            const product = products.get(ref.productId);
            const variant = resolvePreview(product, ref.variantId);
            return { ref, product, variant };
          });
          return (
            <article key={outfit.id} className="ui-card overflow-hidden">
              <div className="relative flex h-48 items-center justify-center bg-[var(--inset-bg)]">
                <FitMannequin
                  items={previewItems.map(({ product, variant }) => ({
                    productId: product?.id,
                    title: product?.title || "Item",
                    category: product?.category,
                    variantName: variant?.name,
                  }))}
                  className="h-full w-full max-w-[230px] p-3"
                />
                <span className="absolute left-3 top-3 rounded-full bg-[var(--app-bg)]/85 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[var(--app-text)] backdrop-blur">
                  {outfit.items.length} item{outfit.items.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="space-y-2.5 p-3.5">
                <h3 className="truncate text-[15px] font-extrabold">{outfit.name}</h3>
                {previewItems.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400">This outfit has no items.</p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {previewItems.map(({ ref, product, variant }) => {
                      const image = variant?.imageUrl || product?.image || null;
                      const label = product?.title || "Unavailable item";
                      return (
                        <div key={`${ref.productId}:${ref.variantId ?? "base"}`} className="w-[106px] shrink-0">
                          <div className="aspect-square w-full overflow-hidden rounded-2xl border border-[var(--card-edge)] bg-[var(--inset-bg)]">
                            {image ? (
                              <img src={image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="grid h-full w-full place-items-center text-lg font-black text-gray-400">{label.charAt(0)}</div>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-1 text-[11px] font-bold">{label}</p>
                          {product && (
                            <p className="text-[10.5px] font-semibold text-gray-500 dark:text-gray-400">
                              {formatPrice(variant?.price ?? product.price)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

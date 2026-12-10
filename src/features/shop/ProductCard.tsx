"use client";

import { useState } from "react";
import Link from "next/link";
import ProductMenu from "@/features/shop/ProductMenu";
import ProductImage from "@/components/ui/ProductImage";
import Stars from "@/components/ui/Stars";
import { formatPrice } from "@/lib/format";

interface ProductCardProps {
  product: any;
  showStore?: boolean;
}

// One product tile. The photo is always 6:7; the text block takes the height it needs, so a masonry grid keeps the columns tight.
// Products whose options have their own photo swipe between those photos, and the price follows the one in view.
export default function ProductCard({ product, showStore = true }: ProductCardProps) {
  const photos = (product.product_variants || []).filter((v: any) => v.image_url);
  const [active, setActive] = useState(0);
  const variant = photos[Math.min(active, photos.length - 1)];
  const price = variant?.price ?? product.price;
  const onSale = product.compare_at_price && product.compare_at_price > price;
  const discount = onSale ? Math.round((1 - price / product.compare_at_price) * 100) : 0;
  const soldOut = variant
    ? (variant.stock ?? 1) <= 0
    : product.stock !== undefined && product.stock <= 0 && !(product.product_variants?.length > 0);

  return (
    <div className="group relative flex flex-col h-auto md:h-full bg-[var(--product-card-bg)] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden md:hover:shadow-lg transition-shadow">
      <Link href={`/product/${product.id}`} className="flex flex-col flex-1 min-w-0">
        <div className="relative aspect-[6/7] bg-gray-100 dark:bg-gray-800 overflow-hidden">
          {photos.length > 1 ? (
            <>
              <div
                data-no-swipe
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth));
                }}
                className="flex h-full w-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory no-scrollbar overscroll-x-contain"
              >
                {photos.map((v: any, i: number) => (
                  <div key={v.id || i} className="w-full h-full shrink-0 snap-start">
                    <ProductImage product={product} url={v.image_url} />
                  </div>
                ))}
              </div>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
                {photos.map((v: any, i: number) => (
                  <span key={v.id || i} className={`h-1.5 rounded-full bg-white shadow-sm transition-all ${i === active ? "w-3" : "w-1.5 opacity-60"}`} />
                ))}
              </div>
            </>
          ) : (
            <ProductImage product={product} className="md:group-hover:scale-105 transition-transform duration-500" />
          )}
          {onSale && <span className="absolute top-2.5 left-2.5 h-6 px-2.5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center">-{discount}%</span>}
          {soldOut && <span className="absolute inset-x-2.5 bottom-2.5 h-7 rounded-full bg-black/70 text-white text-xs font-semibold flex items-center justify-center">Sold out</span>}
        </div>
        <div className="px-2.5 pt-2 pb-2.5 flex flex-col gap-0.5 flex-1 min-w-0">
          <h3 className="font-semibold text-sm leading-snug line-clamp-2">{product.title}</h3>
          {(product.rating_count > 0 || (showStore && product.stores?.name)) && (
            <div className="flex items-center gap-1 min-w-0">
              {product.rating_count > 0
                ? <><Stars value={Number(product.rating_avg)} size={12} /><span className="text-[11px] text-gray-500">({product.rating_count})</span></>
                : <span className="text-xs text-gray-500 truncate">{product.stores.name}</span>}
            </div>
          )}
          <p className="pt-0.5 flex items-baseline gap-2 flex-wrap">
            <span className="font-bold text-[15px]">{formatPrice(price)}</span>
            {onSale && <span className="text-xs text-gray-400 line-through">{formatPrice(product.compare_at_price)}</span>}
          </p>
        </div>
      </Link>
      <ProductMenu product={product} variant={photos.length > 1 ? variant : undefined} className="absolute top-2 right-2" />
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ProductMenu from "@/features/shop/ProductMenu";
import ProductImage from "@/components/ui/ProductImage";
import Stars from "@/components/ui/Stars";
import { formatPrice } from "@/lib/format";
import LongPressArea from "@/components/ui/LongPressArea";

interface ProductCardProps {
  product: any;
  showStore?: boolean;
  isRightColumn?: boolean;
}

// One product tile. The photo is always 6:7; the text block takes the height it needs, so a masonry grid keeps the columns tight.
// Products whose options have their own photo swipe between those photos, and the price follows the one in view.
export default function ProductCard({ product, showStore = true, isRightColumn = false }: ProductCardProps) {
  const photos = [...(product.product_variants || [])].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).filter((v: any) => v.image_url);
  const [active, setActive] = useState(0);
  const index = Math.min(active, Math.max(0, photos.length - 1));
  const variant = photos[index];
  const start = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(0);
  const price = variant?.price ?? product.price;
  const onSale = product.compare_at_price && product.compare_at_price > price;
  const discount = onSale ? Math.round((1 - price / product.compare_at_price) * 100) : 0;
  const soldOut = variant
    ? (variant.stock ?? 1) <= 0
    : product.stock !== undefined && product.stock <= 0 && !(product.product_variants?.length > 0);

  const [menuOpen, setMenuOpen] = useState(false);

  // Swiping is handled here instead of a native horizontal scroller: the page's SwipePane sets touch-action: pan-y on
  // everything inside it, which stops a nested scroller from panning sideways.
  const onTouchStart = (e: React.TouchEvent) => {
    if (photos.length < 2 || e.touches.length !== 1) return;
    start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) return;
    swipedAt.current = Date.now();
    const next = Math.max(0, Math.min(photos.length - 1, index + (dx < 0 ? 1 : -1)));
    if (next !== index) setActive(next);
  };

  const handleLinkClick = (e: React.MouseEvent) => {
    if (Date.now() - swipedAt.current < 400) {
      e.preventDefault();
      e.stopPropagation();
    }
    setMenuOpen(false);
  };

  const cardPreview = menuOpen ? (
    <div className="touch-nosel w-[82vw] max-w-[340px] rounded-[22px] bg-[var(--product-card-bg)] border border-gray-200 dark:border-gray-800 p-2.5 flex items-center gap-3 text-left">
      <div className="relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800">
        <ProductImage product={product} url={variant?.image_url} />
        {onSale && (
          <span className="absolute top-1.5 left-1.5 h-5 px-2 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center">
            -{discount}%
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-x-1.5 bottom-1.5 h-5 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center justify-center">
            Sold out
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <p className="font-semibold text-sm leading-snug line-clamp-2">{product.title}</p>
        {(product.rating_count > 0 || (showStore && product.stores?.name)) && (
          <div className="flex items-center gap-1 min-w-0">
            {product.rating_count > 0 ? (
              <>
                <Stars value={Number(product.rating_avg)} size={12} />
                <span className="text-[11px] text-gray-500">({product.rating_count})</span>
              </>
            ) : (
              <span className="text-xs text-gray-500 truncate">{product.stores.name}</span>
            )}
          </div>
        )}
        <p className="pt-0.5 flex items-baseline gap-2 flex-wrap">
          <span className="font-bold text-[15px] ui-num">{formatPrice(price)}</span>
          {onSale && <span className="text-xs text-gray-400 line-through ui-num">{formatPrice(product.compare_at_price)}</span>}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <LongPressArea
      onLongPress={() => setMenuOpen(true)}
      className="group relative flex flex-col h-auto md:h-full bg-[var(--product-card-bg)] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden md:hover:shadow-lg"
    >
      <Link
        href={`/product/${product.id}`}
        draggable={false}
        onClick={handleLinkClick}
        className="flex flex-col flex-1 min-w-0"
      >
        <div
          data-no-swipe={photos.length > 1 ? "" : undefined}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => { start.current = null; }}
          className="relative aspect-[6/7] bg-gray-100 dark:bg-gray-800 overflow-hidden"
        >
          {photos.length > 1 ? (
            <>
              <div className="h-full w-full overflow-hidden">
                <div className="flex h-full w-full transition-transform duration-300 ease-out" style={{ transform: `translate3d(-${index * 100}%,0,0)` }}>
                  {photos.map((v: any, i: number) => (
                    <div key={v.id || i} className="w-full h-full shrink-0">
                      <ProductImage product={product} url={v.image_url} />
                    </div>
                  ))}
                </div>
              </div>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
                {photos.map((v: any, i: number) => (
                  <span key={v.id || i} className={`h-1.5 rounded-full bg-white shadow-sm transition-all ${i === index ? "w-3" : "w-1.5 opacity-60"}`} />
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
      <ProductMenu
        product={product}
        variant={photos.length > 1 ? variant : undefined}
        className="max-md:hidden hover-only absolute top-2 right-2 z-10"
        preview={cardPreview}
        overlayOpen={menuOpen}
        onOverlayClose={() => setMenuOpen(false)}
        isRightColumn={isRightColumn}
      />
    </LongPressArea>
  );
}
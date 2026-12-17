"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import ProductMenu from "@/features/shop/ProductMenu";
import SaveProduct from "@/features/shop/SaveProduct";
import ProductImage from "@/components/ui/ProductImage";
import Avatar from "@/components/ui/Avatar";
import { formatPrice, productCardSlides } from "@/lib/format";
import { useFriendsBought } from "@/lib/friendsBought";
import LongPressArea from "@/components/ui/LongPressArea";

interface ProductCardProps {
  product: any;
  showStore?: boolean;
  isRightColumn?: boolean;
}

const STAR = "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

// One product tile. The square photo follows the reference; the text block takes the height it needs, so a masonry grid keeps the columns tight.
// The cover photo leads; swiping moves through the ordered variations, and the price follows the one in view.
export default function ProductCard({ product, showStore = true, isRightColumn = false }: ProductCardProps) {
  const slides = productCardSlides(product);
  const [active, setActive] = useState(0);
  const index = Math.min(active, Math.max(0, slides.length - 1));
  const slide = slides[index];
  const variant = slide?.variant;
  const start = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(0);
  const price = variant?.price ?? product.price;
  const onSale = product.compare_at_price && product.compare_at_price > price;
  const discount = onSale ? Math.round((1 - price / product.compare_at_price) * 100) : 0;
  const ordered = [...(product.product_variants || [])].sort((a: { sort_order?: number | null }, b: { sort_order?: number | null }) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const hasVariants = ordered.length > 0;
  const soldOut = variant
    ? (variant.stock ?? 1) <= 0
    : hasVariants
      ? !ordered.some((v) => (v.stock ?? 0) > 0)
      : product.stock !== undefined && product.stock <= 0;
  // Like the product page, a product with options shows the first option in stock until a photo swipe picks one.
  const shownVariant = ordered.find((v) => (v.stock ?? 0) > 0) ?? ordered[0];
  const stock: number | undefined = variant ? variant.stock : hasVariants ? shownVariant?.stock ?? 0 : product.stock;
  const lowAt = product.low_stock_threshold ?? 5;
  const lowStock = !soldOut && typeof stock === "number" && stock > 0 && stock <= lowAt;
  const friends = useFriendsBought(product.id);
  const shownBuyers = friends ? friends.buyers.slice(0, 3) : [];
  const moreFriends = friends ? friends.buyers.length - shownBuyers.length : 0;

  const [menuOpen, setMenuOpen] = useState(false);
  const [me, setMe] = useState<any>(undefined);

  useEffect(() => {
    let active = true;
    getAuthUser(createClient()).then(({ data: { user } }) => { if (active) setMe(user); });
    return () => { active = false; };
  }, []);

  // Swiping is handled here instead of a native horizontal scroller: the page's SwipePane sets touch-action: pan-y on
  // everything inside it, which stops a nested scroller from panning sideways.
  const onTouchStart = (e: React.TouchEvent) => {
    if (slides.length < 2 || e.touches.length !== 1) return;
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
    const next = Math.max(0, Math.min(slides.length - 1, index + (dx < 0 ? 1 : -1)));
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
    <div className="touch-nosel w-[82vw] max-w-[340px] rounded-[24px] overflow-hidden border border-indigo-700/70 bg-gray-950 flex items-center gap-3 p-2.5 text-left text-white shadow-2xl">
      <div className="relative w-[84px] h-[84px] rounded-[16px] overflow-hidden shrink-0">
        <ProductImage product={product} url={slide?.url} />
        {onSale && (
          <span className="absolute top-2 left-2 h-5 px-2 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center">
            -{discount}%
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-x-2 bottom-2 h-5 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center justify-center">
            Sold out
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <p className="font-bold text-[16px] leading-snug line-clamp-2">{product.title}</p>
        {product.stores?.name && (
          <span className="text-[12px] text-gray-400 truncate">{product.stores.name}</span>
        )}
        <p className="pt-0.5 flex items-baseline gap-x-1.5 flex-nowrap">
          <span className="font-extrabold text-[26px] leading-none ui-num whitespace-nowrap">{formatPrice(price)}</span>
          {onSale && <span className="text-[11px] text-gray-400 line-through ui-num whitespace-nowrap">{formatPrice(product.compare_at_price)}</span>}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <LongPressArea
      onLongPress={() => setMenuOpen(true)}
      className="@container/card group relative flex flex-col h-auto md:h-full min-w-0 border border-gray-200/70 dark:border-white/[0.06] bg-[var(--product-card-bg)] rounded-[22px] md:rounded-[28px] overflow-hidden md:hover:shadow-lg"
    >
      <Link
        href={`/product/${product.id}`}
        draggable={false}
        onClick={handleLinkClick}
        className="flex flex-col flex-1 min-w-0 group"
      >
        <div
          data-no-swipe={slides.length > 1 ? "" : undefined}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => { start.current = null; }}
          className="relative aspect-square bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-[22px] md:rounded-[28px]"
        >
          {slides.length > 1 ? (
            <>
              <div className="h-full w-full overflow-hidden">
                <div className="flex h-full w-full transition-transform duration-300 ease-out" style={{ transform: `translate3d(-${index * 100}%,0,0)` }}>
                  {slides.map((s, i) => (
                    <div key={s.key || i} className="w-full h-full shrink-0">
                      <ProductImage product={product} url={s.url} />
                    </div>
                  ))}
                </div>
              </div>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
                {slides.map((s, i) => (
                <span key={s.key || i} className={`h-1.5 md:h-2 rounded-full bg-white shadow-sm transition-all ${i === index ? "w-5 md:w-7" : "w-1.5 md:w-2 opacity-60"}`} />
                ))}
              </div>
            </>
          ) : (
            <ProductImage product={product} url={slide?.url} className="md:group-hover:scale-105 transition-transform duration-500" />
          )}
          {onSale && <span className="absolute top-3 left-3 md:top-6 md:left-6 h-7 md:h-[clamp(2rem,6cqi,3.5rem)] px-2.5 md:px-5 rounded-full bg-red-500 text-white text-[12px] md:text-[clamp(12px,2.5cqi,24px)] font-bold flex items-center whitespace-nowrap">-{discount}%</span>}
          {soldOut && <span className="absolute inset-x-3 bottom-3 h-7 rounded-full bg-black/70 text-white text-[12px] font-semibold flex items-center justify-center">Sold out</span>}
          {me !== undefined && <div className="absolute top-3 right-3 md:top-6 md:right-6" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}><SaveProduct productId={product.id} me={me} compact /></div>}
        </div>
        <div className="px-2.5 pt-2.5 pb-3 md:px-6 md:pt-5 md:pb-6 flex flex-col gap-2 md:gap-[clamp(8px,1.3cqi,16px)] flex-1 min-w-0">
          <h3 className="font-bold text-[clamp(16px,7.5cqi,56px)] leading-[1.08] tracking-[-0.02em] line-clamp-2">{product.title}</h3>
          {/* Store name removed per brief #43 */}
          {(lowStock || product.rating_count > 0) && (
            <div className="flex items-center gap-x-2 gap-y-1 min-w-0 flex-wrap">
              {lowStock && (
                <span className="h-7 md:h-[clamp(2rem,6cqi,3.5rem)] px-2 md:px-[clamp(8px,2.2cqi,20px)] rounded-full text-[11px] md:text-[clamp(11px,2.5cqi,22px)] font-semibold flex items-center bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 whitespace-nowrap shrink-0">Only {stock} left</span>
              )}
              {product.rating_count > 0 && (
                <span className="flex items-center gap-1 min-w-0 whitespace-nowrap shrink-0">
                  <svg className="w-3 h-3 md:w-[clamp(12px,3cqi,26px)] md:h-[clamp(12px,3cqi,26px)] text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d={STAR} /></svg>
                  <span className="text-[12px] md:text-[clamp(12px,2.8cqi,24px)] font-bold">{Number(product.rating_avg).toFixed(1)}</span>
                  <span className="text-[11px] md:text-[clamp(11px,2.4cqi,20px)] text-gray-500">({product.rating_count})</span>
                </span>
              )}
            </div>
          )}
          <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 min-w-0">
            <span className="font-extrabold text-[clamp(12px,7cqi,52px)] leading-none tracking-[-0.02em] ui-num whitespace-nowrap shrink-0">{formatPrice(price)}</span>
            {onSale && <span className="text-[clamp(9px,3.4cqi,28px)] text-gray-500 line-through ui-num whitespace-nowrap shrink-0">{formatPrice(product.compare_at_price)}</span>}
          </p>
          {shownBuyers.length > 0 && (
            <div className="flex items-center gap-1.5 md:gap-[clamp(6px,1.5cqi,18px)] pt-1 min-w-0">
              <div className="flex items-center -space-x-2">
                {shownBuyers.map((b) => (
                  <Avatar key={b.id} url={b.avatar_url} name={b.display_name || b.username} size={48} className="!w-10 !h-10 md:!w-14 md:!h-14 ring-2 ring-[var(--product-card-bg)]" />
                ))}
              </div>
              {moreFriends > 0 && <span className="text-[12px] md:text-[clamp(12px,3cqi,26px)] font-semibold ui-num whitespace-nowrap">+{moreFriends}</span>}
            </div>
          )}
        </div>
      </Link>
      <ProductMenu
        product={product}
        variant={slide?.variant}
        className="max-md:hidden hover-only absolute top-2 right-2 z-10"
        preview={cardPreview}
        overlayOpen={menuOpen}
        onOverlayClose={() => setMenuOpen(false)}
        isRightColumn={isRightColumn}
      />
    </LongPressArea>
  );
}

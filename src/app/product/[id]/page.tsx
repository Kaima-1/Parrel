"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ProductPageSkeleton } from "@/components/ui/PageSkeletons";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { addToLocalCart, readCart } from "@/lib/cart";
import { writeJson } from "@/lib/storage";
import { getAuthUser } from "@/lib/auth";
import Navbar from "@/components/layout/Navbar";
import Stars from "@/components/ui/Stars";
import PagerDots from "@/components/ui/PagerDots";
import { trackView } from "@/lib/track";
import ProductImage from "@/components/ui/ProductImage";
import ProductMenu from "@/features/shop/ProductMenu";
import ProductFitCheck from "@/features/shop/ProductFitCheck";
import ProductCard from "@/features/shop/ProductCard";
import ProductGrid from "@/features/shop/ProductGrid";
import Reviews from "@/features/shop/Reviews";
import ProductPosts from "@/features/shop/ProductPosts";
import NotifyMe from "@/features/shop/NotifyMe";
import SaveProduct from "@/features/shop/SaveProduct";
import ProductQuestions from "@/features/shop/ProductQuestions";
import RecentlyViewed from "@/features/shop/RecentlyViewed";
import { formatPrice, productImages } from "@/lib/format";
import { categoryLabel } from "@/lib/categories";

import CachedImage from "@/components/ui/CachedImage";
type Tab = "description" | "delivery";

const FIT_FIELDS: [string, string][] = [["material", "Material"], ["fit", "Fit"], ["stretch", "Stretch"], ["care", "Care"], ["model", "Model"], ["fabric-weight", "Fabric weight"]];

function fitDetails(tags: unknown) {
  const list = Array.isArray(tags) ? tags.map(String) : [];
  return FIT_FIELDS.map(([key, label]) => {
    const value = list.find((t) => t.startsWith(`${key}:`))?.slice(key.length + 1).trim();
    return value ? { label, value } : null;
  }).filter(Boolean) as { label: string; value: string }[];
}

function sizeGuideRows(guide: string) {
  return guide.split("|").map((part) => part.trim()).filter(Boolean).map((part) => {
    const at = part.indexOf(":");
    return at > 0 ? { size: part.slice(0, at).trim(), detail: part.slice(at + 1).trim() } : { size: "", detail: part };
  });
}

export default function ProductPage() {
  const id = useParams().id as string;
  const supabase = createClient();

  const [product, setProduct] = useState<any>(null);
  const [zones, setZones] = useState<any[]>([]);
  const [related, setRelated] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [imageIndex, setImageIndex] = useState(0);
  const [variant, setVariant] = useState<any>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const addTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("description");
  const [rating, setRating] = useState({ avg: 0, n: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const barWrapRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const barStuckRef = useRef(false);
  const barSpaceRef = useRef(0);
  const [barStuck, setBarStuck] = useState(false);
  const [barSpace, setBarSpace] = useState(0);

  // Keeps the buy bar pinned for the whole page once it reaches the top bar (sticky alone stops at the buy box end)
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait) and (pointer: coarse) and (max-width: 1024px)");
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;top:var(--topbar-h,53px)";
    document.body.appendChild(probe);
    let raf = 0;
    const setStuck = (next: boolean, h: number) => {
      if (barStuckRef.current === next && barSpaceRef.current === h) return;
      barStuckRef.current = next;
      barSpaceRef.current = h;
      setBarStuck(next);
      setBarSpace(h);
    };
    const update = () => {
      raf = 0;
      const wrap = barWrapRef.current, bar = barRef.current;
      if (!wrap || !bar || !mq.matches) { setStuck(false, 0); return; }
      if (wrap.getBoundingClientRect().top <= probe.getBoundingClientRect().top) {
        if (!barStuckRef.current) setStuck(true, bar.offsetHeight);
      } else if (barStuckRef.current) setStuck(false, 0);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    // Keeps the placeholder height in sync if the bar rewraps while pinned (font zoom, text change)
    const ro = new ResizeObserver(() => {
      const bar = barRef.current;
      if (barStuckRef.current && bar) {
        const h = bar.offsetHeight;
        if (h !== barSpaceRef.current) { barSpaceRef.current = h; setBarSpace(h); }
      }
    });
    if (barRef.current) ro.observe(barRef.current);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    mq.addEventListener("change", onScroll);
    update();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mq.removeEventListener("change", onScroll);
      probe.remove();
    };
  }, [loading]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      setMe(user);
      const { data } = await supabase.from("products").select("*, stores ( id, name, handle, owner_id, logo_url, description, vacation_mode, return_policy, size_guide ), product_variants (*)").eq("id", id).maybeSingle();
      if (!data) return setLoading(false);
      const store = Array.isArray(data.stores) ? data.stores[0] : data.stores;
      const ordered = [...(data.product_variants || [])].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      setProduct({ ...data, stores: store, product_variants: ordered });
      trackView(supabase, "product", data.id);
      if (ordered.length > 0) setVariant(ordered.find((v: any) => v.stock > 0) || ordered[0]);
      const [zoneRes, relatedRes, ratingRes] = await Promise.all([
        supabase.from("delivery_zones").select("*").eq("store_id", data.store_id).order("fee"),
        supabase.from("products").select("*, stores ( name, handle, owner_id ), product_variants ( id, name, price, stock, image_url, sort_order )").eq("store_id", data.store_id).eq("published", true).neq("id", id).order("created_at", { ascending: false }).limit(4),
        supabase.from("product_reviews").select("rating").eq("product_id", id),
      ]);
      setZones(zoneRes.data || []);
      setRelated(relatedRes.data || []);
      const rs = ratingRes.data || [];
      setRating({ n: rs.length, avg: rs.length ? rs.reduce((s: number, r: any) => s + r.rating, 0) / rs.length : 0 });
      setLoading(false);
    })();
    return () => { if (addTimer.current) clearTimeout(addTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <LoadingGate><ProductPageSkeleton /></LoadingGate>;
  if (!product) return <div className="min-h-screen bg-gray-50 dark:bg-black p-8 text-center text-gray-500">Product not found.</div>;

  const images = productImages(product);
  const variants: any[] = product.product_variants || [];
  const price = variant?.price || product.price;
  const stock = variants.length > 0 ? variant?.stock ?? 0 : product.stock;
  const onSale = product.compare_at_price && product.compare_at_price > price;
  const discountPct = onSale ? Math.round((1 - price / product.compare_at_price) * 100) : 0;
  const isMine = me?.id === product.stores?.owner_id;
  const cheapest = zones.length ? Math.min(...zones.map((z) => z.fee)) : null;
  const maxQty = Math.max(1, Math.min(stock || 1, 10));
  const away = !!product.stores?.vacation_mode;
  const canBuy = stock > 0 && !away && (!variants.length || !!variant);
  const addLabel = added ? "Added ✓" : canBuy ? "Add to cart" : away ? "Store on break" : stock <= 0 ? "Sold out" : "Choose an option";
  const disabledLook = "!bg-gray-200 dark:!bg-white/10 !text-gray-400 dark:!text-gray-500 !border-transparent !shadow-none cursor-not-allowed";
  const addToCart = () => {
    if (!canBuy) return;
    addToLocalCart({
      product: { id: product.id, title: product.title, price: product.price, image_urls: product.image_urls, image_url: product.image_url },
      variant: variant ? { id: variant.id, name: variant.name, price: variant.price, image_url: variant.image_url } : null,
      quantity: qty,
    });
    setAdded(true);
    if (addTimer.current) clearTimeout(addTimer.current);
    addTimer.current = setTimeout(() => setAdded(false), 1800);
  };
  const buyNow = () => {
    if (!canBuy) return;
    const cartItemId = addToLocalCart({
      product: { id: product.id, title: product.title, price: product.price, image_urls: product.image_urls, image_url: product.image_url },
      variant: variant ? { id: variant.id, name: variant.name, price: variant.price, image_url: variant.image_url } : null,
      quantity: qty,
      silent: true,
    });
    const line = readCart().find((l) => l.cartItemId === cartItemId);
    if (line) writeJson("local", "checkout_items", [line]);
    router.push("/checkout");
  };
  const lowAt = product.low_stock_threshold ?? 5;
  const fit = fitDetails(product.tags);
  const sizes = product.size_guide ? sizeGuideRows(product.size_guide) : [];

  const scrollTo = (i: number) => { const el = scroller.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" }); setImageIndex(i); };

  // Picking a variation that has its own photo jumps the gallery to it (it is added to the end of the gallery if it is not already in it)
  const gallery = variant?.image_url && !images.includes(variant.image_url) ? [...images, variant.image_url] : images;
  const chooseVariant = (v: any) => {
    setVariant(v); setQty(1);
    if (v.image_url) { const i = gallery.indexOf(v.image_url); const target = i >= 0 ? i : images.length; setTimeout(() => scrollTo(target), 30); }
  };

  const glassBar = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div className="min-w-[6rem] flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate">Price</p>
        <p className="text-xl font-black tabular-nums truncate leading-tight">{formatPrice(price)}</p>
      </div>
      <button onClick={addToCart} disabled={!canBuy} aria-live="polite" className={`ui-btn-ghost h-12 px-4 rounded-full text-sm font-bold whitespace-nowrap shrink-0 transition-transform ${canBuy ? "press" : disabledLook}`}>{addLabel}</button>
      <button onClick={buyNow} disabled={!canBuy} className={`ui-btn h-12 px-5 text-sm whitespace-nowrap shrink-0 ${canBuy ? "press" : disabledLook}`}>Buy now</button>
    </div>
  );

  const qtyBox = (
    <div className="flex items-center h-12 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A084B] shrink-0">
      <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" disabled={qty <= 1} className="w-11 h-full rounded-l-full active:bg-gray-100 dark:active:bg-gray-800 disabled:opacity-30 text-lg">−</button>
      <span className="w-8 text-center font-bold">{qty}</span>
      <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} aria-label="Increase quantity" disabled={qty >= maxQty} className="w-11 h-full rounded-r-full active:bg-gray-100 dark:active:bg-gray-800 disabled:opacity-30 text-lg">+</button>
    </div>
  );

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 overflow-x-clip">
        <div className="max-w-6xl mx-auto md:p-8">
          <nav className="hidden md:flex text-sm text-gray-500 mb-4 items-center gap-2 flex-wrap">
            <Link href="/explore" className="hover:text-gray-900 dark:hover:text-white">Shop</Link><span>/</span>
            {product.category && <><span>{categoryLabel(product.category)}</span><span>/</span></>}
            <span className="text-gray-900 dark:text-gray-100 truncate max-w-[260px]">{product.title}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-10">
            {/* Gallery: swipe on phones, arrows on desktop */}
            <div className="lg:sticky lg:top-6 self-start min-w-0">
              <div className="relative md:rounded-3xl overflow-hidden bg-gray-100 dark:bg-gray-800 md:border border-gray-200 dark:border-gray-800">
                <div ref={scroller} onScroll={(e) => setImageIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))} className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar aspect-[4/5] md:aspect-square overscroll-x-contain [-webkit-overflow-scrolling:touch]">
                  {(gallery.length ? gallery : [null]).map((src, i) => (
                    <div key={i} className="relative w-full min-w-full shrink-0 snap-start"><div className="absolute inset-0"><ProductImage url={src} alt={product.title} /></div></div>
                  ))}
                </div>
                {onSale && <span className="absolute top-3 left-3 h-7 px-3 rounded-full bg-red-500 text-white text-xs font-bold flex items-center">-{discountPct}%</span>}
                {gallery.length > 1 && (
                  <>
                    <div className="absolute bottom-3 inset-x-0 flex justify-center pointer-events-none"><span className="px-2.5 py-1.5 rounded-full bg-black/35 backdrop-blur-sm"><PagerDots count={gallery.length} index={imageIndex} tone="light" /></span></div>
                    <button onClick={() => scrollTo(Math.max(0, imageIndex - 1))} aria-label="Previous image" className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 text-white items-center justify-center hover:bg-black/70"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg></button>
                    <button onClick={() => scrollTo(Math.min(gallery.length - 1, imageIndex + 1))} aria-label="Next image" className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 text-white items-center justify-center hover:bg-black/70"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>
                  </>
                )}
              </div>
              {gallery.length > 1 && (
                <div className="hidden md:flex gap-2 mt-3 overflow-x-auto no-scrollbar">
                  {gallery.map((src, i) => <button key={src} onClick={() => scrollTo(i)} className={`w-16 h-16 rounded-2xl overflow-hidden shrink-0 border-2 transition-colors ${i === imageIndex ? "border-black dark:border-white" : "border-transparent opacity-70 hover:opacity-100"}`}><CachedImage src={src} alt="" className="w-full h-full object-cover" /></button>)}
                </div>
              )}
            </div>

            {/* Buy box */}
            <div className="min-w-0 px-4 md:px-0 pt-5 md:pt-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/store/${product.stores?.handle}`} className="text-sm font-semibold text-blue-600 dark:text-blue-400">{product.stores?.name}</Link>
                  <h1 className="text-2xl md:text-3xl font-black mt-1 break-words leading-tight">{product.title}</h1>
                  {product.brand && <p className="text-sm text-gray-500 mt-1">{product.brand}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                <SaveProduct productId={id} me={me} />
                <ProductMenu product={product} context="page" variant={variant} onAddToCart={addToCart} buttonClassName="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] flex items-center justify-center active:bg-gray-100 dark:active:bg-gray-800" />
                </div>
              </div>

              <a href="#reviews" className="inline-flex items-center gap-2 mt-3 min-h-[32px]">
                <Stars value={rating.avg} size={18} />
                <span className="text-sm font-semibold">{rating.n > 0 ? rating.avg.toFixed(1) : "No ratings yet"}</span>
                {rating.n > 0 && <span className="text-sm text-gray-500">{rating.n} review{rating.n === 1 ? "" : "s"}</span>}
              </a>

              <div className="mt-3 flex items-end gap-3 flex-wrap">
                <span className="text-3xl md:text-4xl font-black">{formatPrice(price)}</span>
                {onSale && <><span className="text-lg text-gray-400 line-through">{formatPrice(product.compare_at_price)}</span><span className="h-6 px-2.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold flex items-center">Save {discountPct}%</span></>}
              </div>

              {away && <p className="mt-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-4 py-3">This store is on a break and is not taking orders right now.</p>}

              {variants.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm font-semibold mb-2">Option: <span className="font-normal text-gray-500">{variant?.name}</span></p>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => {
                      const on = variant?.id === v.id;
                      const out = v.stock <= 0;
                      return v.image_url ? (
                        <button key={v.id} onClick={() => chooseVariant(v)} disabled={out} aria-pressed={on} className={`flex items-center gap-2 h-14 pl-1.5 pr-4 rounded-full border-2 transition-colors ${on ? "border-black dark:border-white bg-gray-100 dark:bg-gray-800" : "border-gray-200 dark:border-gray-700"} ${out ? "opacity-40" : ""}`}>
                          <span className="w-11 h-11 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0"><CachedImage src={v.image_url} alt="" className="w-full h-full object-cover" /></span>
                          <span className={`text-sm font-semibold ${out ? "line-through" : ""}`}>{v.name}</span>
                        </button>
                      ) : (
                        <button key={v.id} onClick={() => chooseVariant(v)} disabled={out} aria-pressed={on} className={`h-11 px-5 rounded-full text-sm font-semibold border-2 transition-colors ${on ? "border-black dark:border-white bg-gray-100 dark:bg-gray-800" : "border-gray-200 dark:border-gray-700"} ${out ? "opacity-40 line-through" : ""}`}>{v.name}</button>
                      );
                    })}
                  </div>
                </div>
              )}

              <ProductFitCheck product={product} me={me} />

              <div className="mt-6 flex items-center gap-3 flex-wrap">
                {qtyBox}
                <span className={`h-8 px-3.5 rounded-full text-sm font-semibold flex items-center ${stock > 0 ? (stock <= lowAt ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400" : "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400") : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"}`}>{stock > 0 ? (stock <= lowAt ? `Only ${stock} left` : "In stock") : "Out of stock"}</span>
              </div>

              {stock <= 0 && !away && !isMine && <NotifyMe productId={id} me={me} />}

              <div ref={barWrapRef} className="portrait-action-mobile mb-4" style={barSpace ? { height: barSpace } : undefined}>
                <div ref={barRef} className={`portrait-action-bar portrait-action-bleed ${barStuck ? "is-stuck" : ""}`}>{glassBar}</div>
              </div>
              <div className="portrait-action-inline grid grid-cols-2 gap-3 mt-6">
                <button onClick={addToCart} disabled={!canBuy} aria-live="polite" className={`h-13 py-3.5 rounded-full font-bold border-2 transition-colors ${canBuy ? "border-black dark:border-white hover:bg-gray-100 dark:hover:bg-gray-900 press" : disabledLook}`}>{addLabel}</button>
                <button onClick={buyNow} disabled={!canBuy} className={`py-3.5 rounded-full font-bold transition-opacity ${canBuy ? "bg-black dark:bg-white text-white dark:text-black hover:opacity-85 press" : disabledLook}`}>Buy now</button>
              </div>

              {isMine && <Link href={`/dashboard/products/${product.id}/edit`} className="hidden md:flex mt-3 h-12 items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 font-semibold hover:bg-gray-100 dark:hover:bg-gray-900">Edit product</Link>}

              <div className="mt-6 grid sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-3xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Delivery</p>
                  <p className="font-semibold">{cheapest === null ? "Arranged with the seller" : cheapest === 0 ? "Free delivery available" : `From ${formatPrice(cheapest)}`}</p>
                  <p className="text-xs text-gray-500 mt-1">{zones.length > 0 ? `${zones.length} delivery area${zones.length === 1 ? "" : "s"}. Choose yours at checkout.` : "Message the seller to agree delivery."}</p>
                </div>
                <div className="p-4 rounded-3xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Sold by</p>
                  <Link href={`/store/${product.stores?.handle}`} className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">{product.stores?.logo_url ? <CachedImage src={product.stores.logo_url} alt="" className="w-full h-full object-cover" /> : product.stores?.name?.charAt(0)}</div>
                    <span className="font-semibold truncate">{product.stores?.name}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Details */}
          <section className="mt-8 mx-4 md:mx-0 bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl">
            <div className="flex gap-2 p-3 border-b border-gray-200 dark:border-gray-800">
              {([["description", "Description"], ["delivery", "Delivery and returns"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`h-10 px-5 rounded-full text-sm font-semibold whitespace-nowrap ${tab === k ? "bg-black text-white dark:bg-white dark:text-black" : "bg-gray-100 dark:bg-white/10"}`}>{l}</button>)}
            </div>
            <div className="p-5 md:p-8">
              {tab === "description" && (
                <div className="max-w-3xl">
                  <p className="whitespace-pre-wrap break-words text-gray-700 dark:text-gray-300 leading-relaxed">{product.description || "The seller has not added a description yet."}</p>
                  {fit.length > 0 && (
                    <div className="mt-5 rounded-2xl bg-gray-50 dark:bg-[#0A084B] p-4">
                      <p className="text-sm font-bold mb-3">Material &amp; fit</p>
                      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                        {fit.map((f) => <div key={f.label} className="flex justify-between gap-3 border-b border-gray-100 dark:border-gray-800 pb-2"><dt className="text-gray-500 shrink-0">{f.label}</dt><dd className="font-semibold text-right break-words">{f.value}</dd></div>)}
                      </dl>
                    </div>
                  )}
                  {sizes.length > 0 && (
                    <div className="mt-5 rounded-2xl bg-gray-50 dark:bg-[#0A084B] p-4">
                      <p className="text-sm font-bold mb-3">Size chart</p>
                      {sizes.some((s) => s.size) ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left">
                            <thead><tr className="text-xs uppercase tracking-wider text-gray-500"><th className="py-2 pr-4">Size</th><th className="py-2">Measurements</th></tr></thead>
                            <tbody>{sizes.map((s, i) => <tr key={i} className="border-t border-gray-200 dark:border-gray-800"><td className="py-2 pr-4 font-bold whitespace-nowrap">{s.size}</td><td className="py-2 text-gray-600 dark:text-gray-400">{s.detail}</td></tr>)}</tbody>
                          </table>
                        </div>
                      ) : <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{product.size_guide}</p>}
                    </div>
                  )}
                  <dl className="mt-6 grid grid-cols-2 gap-y-3 text-sm max-w-md">
                    {product.category && <><dt className="text-gray-500">Category</dt><dd className="font-semibold">{categoryLabel(product.category)}</dd></>}
                    {product.brand && <><dt className="text-gray-500">Brand</dt><dd className="font-semibold">{product.brand}</dd></>}
                    {product.sku && <><dt className="text-gray-500">SKU</dt><dd className="font-semibold break-all">{product.sku}</dd></>}
                    {product.weight_grams ? <><dt className="text-gray-500">Weight</dt><dd className="font-semibold">{product.weight_grams} g</dd></> : null}
                    <dt className="text-gray-500">Availability</dt><dd className="font-semibold">{stock > 0 ? "In stock" : "Out of stock"}</dd>
                  </dl>
                </div>
              )}
              {tab === "delivery" && (
                <div className="max-w-xl">
                  {zones.length === 0 ? <p className="text-gray-500">This seller has not published delivery areas. Message them to arrange delivery.</p> : (
                    <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
                      {zones.map((z) => <div key={z.id} className="flex justify-between px-4 py-3 text-sm"><span className="font-semibold">{z.name}</span><span>{formatPrice(z.fee)}</span></div>)}
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-3">Delivery is charged per store at checkout. Contact the seller for delivery times.</p>
                  {product.stores?.size_guide && (
                    <details className="mt-5 group">
                      <summary className="text-sm font-bold cursor-pointer list-none flex items-center justify-between">Size guide<span className="text-gray-400 group-open:rotate-180 transition-transform">&#9662;</span></summary>
                      <pre className="mt-2 text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words font-mono bg-gray-50 dark:bg-black/30 rounded-2xl p-3">{product.stores.size_guide}</pre>
                    </details>
                  )}
                  {product.stores?.return_policy && <div className="mt-5"><p className="text-sm font-bold mb-1">Returns</p><p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{product.stores.return_policy}</p></div>}
                </div>
              )}
            </div>
          </section>

          <div className="mt-8 px-4 md:px-0"><Reviews productId={id} me={me} isOwner={isMine} variantNames={variants.map((v) => v.name)} /></div>

          <ProductPosts productId={id} />

          <RecentlyViewed product={product} />

          <ProductQuestions productId={id} me={me} isOwner={isMine} />

          {related.length > 0 && (
            <section className="mt-10 px-4 md:px-0">
              <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-bold">More from {product.stores?.name}</h2><Link href={`/store/${product.stores?.handle}`} className="text-sm font-semibold text-blue-600 dark:text-blue-400">View store</Link></div>
              <ProductGrid className="-mx-2.5 md:mx-0 md:grid-cols-4 md:gap-5">{related.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}</ProductGrid>
            </section>
          )}
        </div>
      </main>

    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductCard from "@/features/shop/ProductCard";
import CachedImage from "@/components/ui/CachedImage";
import LoadingGate from "@/components/ui/LoadingGate";
import { ProductGridSkeleton } from "@/components/ui/PageSkeletons";
import { CATEGORIES } from "@/lib/categories";
import { getCache, setCache } from "@/lib/cache";
import { formatPrice, productImages } from "@/lib/format";
import { haptics } from "@/lib/haptics";

// ---------------------------------------------------------------------------------------------
// Shop: the home page. Laid out like the big shopping apps.
//   search bar > category pills > promo banners > category circles > deals rail > stores > product grid with tabs
// Everything is real data from the database. The feed of posts lives at /feed.
// ---------------------------------------------------------------------------------------------

const SELECT = "*, stores ( name, handle, owner_id ), product_variants ( id )";
const PAGE = 24;

type Tab = "foryou" | "new" | "deals" | "top";
const TABS: { key: Tab; label: string }[] = [
  { key: "foryou", label: "For you" },
  { key: "new", label: "New in" },
  { key: "deals", label: "Deals" },
  { key: "top", label: "Top rated" },
];

const CAT_ICON: Record<string, string> = { women: "👗", men: "👔", jewelry: "💍", shoes: "👟", beauty: "💄", kids: "🧸", home: "🏠", electronics: "🎧", other: "✨" };

const onSale = (p: any) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
const pct = (p: any) => Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100);

interface Slice { items: any[]; more: boolean }
interface Banner { title: string; sub: string; cta: string; emoji: string; action?: () => void; href?: string }

export default function ShopHome() {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("foryou");
  const [cat, setCat] = useState<string>("all");
  const key = `shop:${tab}:${cat}`;
  const cached = getCache<Slice>(key);
  const [items, setItems] = useState<any[]>(cached?.items ?? []);
  const [more, setMore] = useState(cached?.more ?? false);
  const [loading, setLoading] = useState(!cached);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deals, setDeals] = useState<any[]>(() => getCache<any[]>("shop:deals-rail") ?? []);
  const [stores, setStores] = useState<any[]>(() => getCache<any[]>("shop:stores-rail") ?? []);
  const [slide, setSlide] = useState(0);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const gridTop = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);
  const swipe = useRef<number | null>(null);

  // ----- Products for the chosen tab and category -----
  const fetchPage = useCallback(async (from: number, t: Tab, c: string) => {
    let q = supabase.from("products").select(SELECT).eq("published", true);
    if (c !== "all") q = q.eq("category", c);
    if (t === "deals") q = q.gt("compare_at_price", 0).order("created_at", { ascending: false });
    else if (t === "top") q = q.gt("rating_count", 0).order("rating_avg", { ascending: false }).order("rating_count", { ascending: false });
    else if (t === "foryou") q = q.order("rating_count", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
    else q = q.order("created_at", { ascending: false });
    const { data } = await q.range(from, from + PAGE - 1);
    let rows = data || [];
    const full = rows.length === PAGE;
    if (t === "deals") rows = rows.filter(onSale);
    return { rows, full };
  }, [supabase]);

  useEffect(() => {
    const mine = ++reqId.current;
    const hit = getCache<Slice>(key);
    if (hit) { setItems(hit.items); setMore(hit.more); setLoading(false); } else { setLoading(true); setItems([]); }
    (async () => {
      const { rows, full } = await fetchPage(0, tab, cat);
      if (mine !== reqId.current) return;
      setItems(rows);
      setMore(full);
      setLoading(false);
      setCache(key, { items: rows, more: full });
    })();
  }, [tab, cat, key, fetchPage]);

  const loadMore = useCallback(async () => {
    if (busy.current || !more) return;
    busy.current = true;
    setLoadingMore(true);
    const mine = reqId.current;
    try {
      const { rows, full } = await fetchPage(items.length, tab, cat);
      if (mine !== reqId.current) return;
      setItems((prev) => {
        const have = new Set(prev.map((p) => p.id));
        const next = [...prev, ...rows.filter((p) => !have.has(p.id))];
        setCache(key, { items: next, more: full });
        return next;
      });
      setMore(full);
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [more, fetchPage, items.length, tab, cat, key]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) loadMore(); }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, loadMore, items.length]);

  // ----- Rails: deals and stores, loaded once -----
  useEffect(() => {
    (async () => {
      const [d, s] = await Promise.all([
        supabase.from("products").select(SELECT).eq("published", true).gt("compare_at_price", 0).order("created_at", { ascending: false }).limit(30),
        supabase.from("stores").select("id, name, handle, logo_url").eq("published", true).order("created_at", { ascending: false }).limit(14),
      ]);
      const rail = (d.data || []).filter(onSale).sort((a: any, b: any) => pct(b) - pct(a)).slice(0, 12);
      setDeals(rail); setCache("shop:deals-rail", rail);
      setStores(s.data || []); setCache("shop:stores-rail", s.data || []);
    })();
  }, [supabase]);

  const topDiscount = deals.length ? pct(deals[0]) : 0;
  const pickTab = useCallback((t: Tab) => { haptics.select(); setTab(t); gridTop.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, []);
  const pickCat = (c: string) => { if (c === cat) return; haptics.select(); setCat(c); };

  // ----- Banners -----
  const banners = useMemo<Banner[]>(() => [
    { title: "New in", sub: "Fresh drops from independent stores", cta: "Shop new", action: () => pickTab("new"), emoji: "🛍️" },
    ...(topDiscount > 0 ? [{ title: `Up to ${topDiscount}% off`, sub: "Deals from stores on Parrel", cta: "See deals", action: () => pickTab("deals"), emoji: "🏷️" }] : []),
    { title: "Sell on Parrel", sub: "Open your own store and share it with your followers", cta: "Start selling", href: "/store/create", emoji: "🏪" },
  ], [topDiscount, pickTab]);

  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % banners.length), 4800);
    return () => clearInterval(t);
  }, [banners.length]);

  const activeSlide = Math.min(slide, banners.length - 1);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors overflow-x-clip">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto w-full">
          {/* Search bar and category pills, always in reach */}
          <div className="sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 glass-strong px-3 md:px-6 pt-2 pb-2">
            <Link href="/explore" aria-label="Search products, stores and people" className="flex items-center h-11 rounded-full border border-[var(--glass-line)] bg-white/70 dark:bg-[#010023]/80 pl-4 pr-1 press">
              <span className="flex-1 text-[15px] text-gray-500 truncate">Search products, stores and people</span>
              <span className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </span>
            </Link>
            <div data-no-swipe className="mt-2 -mx-3 px-3 md:mx-0 md:px-0 flex gap-1.5 overflow-x-auto no-scrollbar">
              {[{ key: "all", label: "All" }, ...CATEGORIES.map((c) => ({ key: c.key, label: c.short || c.label }))].map((c) => (
                <button key={c.key} onClick={() => pickCat(c.key)} className={`h-8 px-3.5 rounded-full text-[13px] whitespace-nowrap shrink-0 press transition-colors ${cat === c.key ? "bg-[var(--accent)] text-white font-bold" : "bg-black/[0.05] dark:bg-white/10 font-semibold text-gray-700 dark:text-gray-300"}`}>{c.label}</button>
              ))}
            </div>
          </div>

          <div className="px-3 md:px-6 space-y-5 pt-2">
            {/* Promo banners */}
            <div
              className="relative overflow-hidden rounded-3xl shop-hero text-white h-[150px] md:h-[220px]"
              onTouchStart={(e) => { swipe.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => { if (swipe.current == null) return; const dx = e.changedTouches[0].clientX - swipe.current; swipe.current = null; if (Math.abs(dx) > 40) setSlide((s) => (s + (dx < 0 ? 1 : -1) + banners.length) % banners.length); }}
            >
              {banners.map((b, i) => {
                const inner = (
                  <>
                    <div className="min-w-0 max-w-[68%]">
                      <p className="text-[26px] md:text-[40px] font-black leading-[1.05] tracking-tight">{b.title}</p>
                      <p className="mt-1.5 text-[13px] md:text-base text-white/85 line-clamp-2">{b.sub}</p>
                      <span className="mt-3 inline-flex h-9 px-5 items-center rounded-full bg-white text-[#5a001e] text-[13px] font-extrabold">{b.cta}</span>
                    </div>
                    <span aria-hidden className="absolute right-4 md:right-12 top-1/2 -translate-y-1/2 text-[72px] md:text-[120px] opacity-90 select-none">{b.emoji}</span>
                  </>
                );
                const cls = `absolute inset-0 px-5 md:px-12 flex items-center transition-all duration-500 ${i === activeSlide ? "opacity-100 translate-x-0" : "opacity-0 translate-x-6 pointer-events-none"}`;
                return b.href
                  ? <Link key={b.title} href={b.href} className={cls}>{inner}</Link>
                  : <button key={b.title} onClick={b.action} className={`${cls} text-left`}>{inner}</button>;
              })}
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 pointer-events-none">
                {banners.map((b, i) => <span key={b.title} className={`h-1.5 rounded-full transition-all ${i === activeSlide ? "w-5 bg-white" : "w-1.5 bg-white/50"}`} />)}
              </div>
            </div>

            {/* Trust strip */}
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { t: "Secure checkout", s: "Pay with Paystack", d: "M9 12l2 2 4-4m5.6-4A12 12 0 0112 2.9 12 12 0 013.4 6 12 12 0 003 9c0 5.6 3.8 10.3 9 11.6 5.2-1.3 9-6 9-11.6 0-1-.1-2-.4-3z", href: undefined as string | undefined },
                { t: "Buyer protection", s: "Refund policy", d: "M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z", href: "/refund-policy" },
                { t: "Real stores", s: "Independent sellers", d: "M3 9l1.6-5h14.8L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0", href: undefined as string | undefined },
              ].map((x) => {
                const body = (<><svg className="w-5 h-5 mx-auto text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={x.d} /></svg><p className="mt-1 text-[11.5px] md:text-[13px] font-extrabold leading-tight">{x.t}</p><p className="text-[10.5px] md:text-xs text-gray-500 leading-tight">{x.s}</p></>);
                const cls = "rounded-2xl bg-white/70 dark:bg-[#010023] border border-[var(--glass-line)] py-2.5 px-1.5 block";
                return x.href ? <Link key={x.t} href={x.href} className={cls}>{body}</Link> : <div key={x.t} className={cls}>{body}</div>;
              })}
            </div>

            {/* Category circles */}
            <div data-no-swipe className="-mx-3 px-3 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
              <div className="grid grid-rows-2 grid-flow-col auto-cols-[76px] md:auto-cols-[96px] gap-x-2 gap-y-3 w-max">
                {CATEGORIES.map((c) => (
                  <button key={c.key} onClick={() => pickCat(c.key)} className="flex flex-col items-center gap-1.5 press">
                    <span className={`w-[58px] h-[58px] md:w-[72px] md:h-[72px] rounded-full flex items-center justify-center text-[26px] md:text-[32px] transition-all ${cat === c.key ? "bg-[var(--accent)]/15 ring-2 ring-[var(--accent)]" : "bg-black/[0.05] dark:bg-white/[0.07]"}`}>{CAT_ICON[c.key] || "🛍️"}</span>
                    <span className="text-[11.5px] md:text-[13px] font-semibold text-center leading-tight line-clamp-1">{c.short || c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Deals rail */}
            {deals.length >= 2 && (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="flex items-center gap-1.5 text-[17px] font-black"><span className="text-[var(--accent)]">⚡</span> Deals</h2>
                  <button onClick={() => pickTab("deals")} className="text-[13px] font-bold text-[var(--accent)] press">See all</button>
                </div>
                <div data-no-swipe className="-mx-3 px-3 md:mx-0 md:px-0 flex gap-2.5 overflow-x-auto no-scrollbar snap-x-row pb-1">
                  {deals.map((p) => (
                    <Link key={p.id} href={`/product/${p.id}`} className="w-[132px] md:w-[170px] shrink-0 press">
                      <div className="relative aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800">
                        <CachedImage src={productImages(p)[0]} alt={p.title} className="w-full h-full object-cover" />
                        <span className="absolute top-1.5 left-1.5 h-5 px-2 rounded-full bg-red-500 text-white text-[10.5px] font-bold flex items-center">-{pct(p)}%</span>
                      </div>
                      <p className="mt-1.5 flex items-baseline gap-1.5"><span className="font-extrabold text-[14px] text-[var(--accent)]">{formatPrice(p.price)}</span><span className="text-[11px] text-gray-400 line-through">{formatPrice(p.compare_at_price)}</span></p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Stores rail */}
            {stores.length > 1 && (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-[17px] font-black">Stores to follow</h2>
                  <Link href="/explore" className="text-[13px] font-bold text-[var(--accent)] press">Explore</Link>
                </div>
                <div data-no-swipe className="-mx-3 px-3 md:mx-0 md:px-0 flex gap-3 overflow-x-auto no-scrollbar pb-1">
                  {stores.map((s) => (
                    <Link key={s.id} href={`/store/${s.handle}`} className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 press">
                      <span className="w-[60px] h-[60px] rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 ring-2 ring-[var(--accent)]/40 flex items-center justify-center font-bold text-gray-400">
                        {s.logo_url ? <CachedImage src={s.logo_url} alt="" className="w-full h-full object-cover" /> : s.name?.charAt(0)}
                      </span>
                      <span className="text-[11.5px] font-semibold truncate w-full text-center">{s.name}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* The grid, with its own tabs */}
            <div ref={gridTop} className="scroll-mt-[calc(var(--topbar-h,53px)+104px)] md:scroll-mt-28">
              <div data-no-swipe className="sticky top-[calc(var(--topbar-h,53px)+92px)] md:top-[92px] z-30 -mx-3 px-3 md:mx-0 md:px-0 py-1.5 glass-strong flex gap-5 overflow-x-auto no-scrollbar border-b border-[var(--glass-line)]">
                {TABS.map((t) => (
                  <button key={t.key} onClick={() => { if (t.key !== tab) { haptics.select(); setTab(t.key); } }} className={`relative h-9 text-[15px] whitespace-nowrap press ${tab === t.key ? "font-black" : "font-semibold text-gray-500"}`}>
                    {t.label}
                    <span className={`absolute left-0 right-0 -bottom-0.5 mx-auto h-[3px] rounded-full bg-[var(--accent)] transition-all ${tab === t.key ? "w-6 opacity-100" : "w-0 opacity-0"}`} />
                  </button>
                ))}
              </div>

              <div className="mt-3">
                {loading && items.length === 0 ? (
                  <LoadingGate delay={0}><ProductGridSkeleton count={6} /></LoadingGate>
                ) : items.length === 0 ? (
                  <div className="text-center py-16 px-6 text-gray-500">
                    <p className="font-bold text-[17px] text-[var(--app-text)]">{tab === "deals" ? "No deals right now" : tab === "top" ? "No rated products yet" : "Nothing here yet"}</p>
                    <p className="text-sm mt-1">{cat !== "all" ? "Try another category." : "New products appear here as stores add them."}</p>
                    {cat !== "all" && <button onClick={() => setCat("all")} className="mt-4 h-10 px-5 rounded-full bg-[var(--accent)] text-white text-sm font-bold press">Show everything</button>}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 md:gap-4 auto-rows-fr">
                    {items.map((p) => <ProductCard key={p.id} product={p} />)}
                  </div>
                )}
                {more && <div ref={sentinel} className="h-10" aria-hidden />}
                {loadingMore && <div className="mt-3"><ProductGridSkeleton count={2} /></div>}
                {!more && !loading && items.length > 8 && <p className="text-center text-xs text-gray-500 py-8">You have seen it all for now.</p>}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

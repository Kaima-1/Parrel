"use client";

import SwipePane from "@/components/ui/SwipePane";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductCard from "@/features/shop/ProductCard";
import ProductGrid from "@/features/shop/ProductGrid";
import CachedImage from "@/components/ui/CachedImage";
import LoadingGate from "@/components/ui/LoadingGate";
import { ProductGridSkeleton } from "@/components/ui/PageSkeletons";
import { CATEGORIES } from "@/lib/categories";
import { getCache, setCache } from "@/lib/cache";
import { formatPrice, productImages } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import { useScrollRestore } from "@/hooks/useScrollRestore";

// ---------------------------------------------------------------------------------------------
// Shop: the home page. Laid out like the big shopping apps.
//   search bar > category pills > adverts > deals rail > product grid with tabs
// Everything is real data from the database. The feed of posts lives at /feed.
// ---------------------------------------------------------------------------------------------

const SELECT = "*, stores ( name, handle, owner_id ), product_variants ( id, name, price, stock, image_url )";
const PAGE = 24;

type Tab = "foryou" | "new" | "deals" | "top";
const TABS: { key: Tab; label: string }[] = [
  { key: "foryou", label: "For you" },
  { key: "new", label: "New in" },
  { key: "deals", label: "Deals" },
  { key: "top", label: "Top rated" },
];
const CATS = [{ key: "all", label: "All" }, ...CATEGORIES.map((c) => ({ key: c.key, label: c.short || c.label }))];
const CAT_KEYS = CATS.map((c) => c.key);

const onSale = (p: any) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
const pct = (p: any) => Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100);

interface Slice { items: any[]; more: boolean }
interface Advert { id: string; title: string; subtitle: string; cta_label: string; link_url: string; image_url: string | null }
const FALLBACK_ADVERTS: Advert[] = [
  { id: "f1", title: "New in", subtitle: "Fresh drops from independent stores", cta_label: "Shop new", link_url: "/explore", image_url: null },
  { id: "f2", title: "Sell on Parrel", subtitle: "Open your own store and share it with your followers", cta_label: "Start selling", link_url: "/store/create", image_url: null },
];

export default function ShopHome() {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("foryou");
  const [cat, setCat] = useState<string>("all");
  const key = `shop:${tab}:${cat}`;
  // Everything starts empty so the first render matches the server; the device cache is applied right after hydration
  const [items, setItems] = useState<any[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deals, setDeals] = useState<any[]>([]);
  const [adverts, setAdverts] = useState<Advert[]>([]);
  useScrollRestore("home", !loading);
  useIsoLayoutEffect(() => {
    const d = getCache<any[]>("shop:deals-rail"); if (d) setDeals(d);
    const a = getCache<Advert[]>("shop:adverts"); if (a) setAdverts(a);
  }, []);
  const [slide, setSlide] = useState(0);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLDivElement>(null);
  const stuckRef = useRef(false);

  // Bring the section back to sit just under the (stuck) sub-tab row; mirrors the store page.
  const raiseTabs = (smooth = true) => setTimeout(() => {
    const a = anchorRef.current, s = tabRef.current;
    if (!a) return;
    const subTop = s ? parseFloat(getComputedStyle(s).top) || 0 : 0;
    const y = a.getBoundingClientRect().top + window.scrollY - subTop;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" });
  }, 50);
  const settle = () => { if (stuckRef.current) raiseTabs(false); };
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const a = anchorRef.current, s = tabRef.current;
      if (!a || !s) return;
      const subTop = parseFloat(getComputedStyle(s).top) || 0;
      const now = a.getBoundingClientRect().top <= subTop + 1;
      if (now !== stuckRef.current) stuckRef.current = now;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener("scroll", onScroll, { passive: true });
    check();
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [loading]);
  // The tabs glue themselves right under the search bar, whatever height it really has (no gap, no overlap).
  // The sticky top is built from --topbar-h (which already includes the safe-area inset on phones),
  // so the offset here is just the header's rendered height.
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--shop-head-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty("--shop-head-h"); };
  });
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

  useIsoLayoutEffect(() => {
    const mine = ++reqId.current;
    const hit = getCache<Slice>(key);
    // On a cache miss the previous list stays on screen until the new one arrives, so the page
    // height never collapses mid-switch (which clamped the scroll position and made it "drop").
    if (hit) { setItems(hit.items); setMore(hit.more); setLoading(false); } else { setLoading(true); }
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

  // ----- Deals rail and adverts, loaded once -----
  useEffect(() => {
    (async () => {
      const [d, ad] = await Promise.all([
        supabase.from("products").select(SELECT).eq("published", true).gt("compare_at_price", 0).order("created_at", { ascending: false }).limit(30),
        supabase.from("adverts").select("id, title, subtitle, cta_label, link_url, image_url").eq("active", true).order("sort_order").order("created_at").limit(10),
      ]);
      const rail = (d.data || []).filter(onSale).sort((a: any, b: any) => pct(b) - pct(a)).slice(0, 12);
      setDeals(rail); setCache("shop:deals-rail", rail);
      if (!ad.error) { setAdverts((ad.data as Advert[]) || []); setCache("shop:adverts", (ad.data as Advert[]) || []); }
    })();
  }, [supabase]);

  // Tapping a tab refilters the grid and brings it back under the (stuck) sub-tab row. "See all"
  // additionally smooth-scrolls the grid to the top, like the store page.
  const pickTab = (t: Tab, smooth = false) => {
    haptics.select();
    setTab(t);
    if (smooth) raiseTabs(true); else settle();
  };
  const pickCat = (c: string) => {
    if (c === cat) return;
    haptics.select();
    setCat(c);
    settle();
  };


  // ----- Adverts: edited by an admin in the admin console. Falls back to two starter slides if none exist. -----
  const slides = adverts.length ? adverts : FALLBACK_ADVERTS;
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const t = setInterval(() => { if (!document.hidden) setSlide((s) => (s + 1) % slides.length); }, 5200);
    return () => clearInterval(t);
  }, [slides.length, paused]);
  const activeSlide = Math.min(slide, slides.length - 1);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors overflow-x-clip">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        {/* Search bar and category pills, always in reach. Direct child of main so the sticky band has room to travel. */}
        <div ref={headRef} className="sticky top-[var(--topbar-h,53px)] md:top-0 z-40 glass-bar pt-2 pb-2">
          <div className="max-w-6xl mx-auto w-full px-3 md:px-6">
            <Link href="/explore" aria-label="Search products, stores and people" className="flex items-center h-11 rounded-full border border-[var(--glass-line)] bg-white/70 dark:bg-[#0A084B]/80 pl-4 pr-1 press">
              <span className="flex-1 text-[15px] text-gray-500 truncate">Search products, stores and people</span>
              <span className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </span>
            </Link>
            <div data-no-swipe role="tablist" aria-label="Shop categories" className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar">
              {CATS.map((c) => (
                <button key={c.key} role="tab" aria-selected={cat === c.key} onClick={() => pickCat(c.key)} className={`h-8 px-3.5 rounded-full text-[13px] whitespace-nowrap shrink-0 press transition-colors ${cat === c.key ? "bg-[var(--accent)] text-white font-bold" : "bg-black/[0.05] dark:bg-white/10 font-semibold text-gray-700 dark:text-gray-300"}`}>{c.label}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Adverts and the deals rail are the same for every category, so they live in a plain block above the tabs. */}
        <div className="max-w-6xl mx-auto w-full px-3 md:px-6 pt-2">
          <div className="space-y-5">
            {/* Adverts: a smooth cross fade, one slide at a time. Swipe or tap the dots to move. */}
            <div
              data-no-swipe
              className="relative overflow-hidden rounded-3xl shop-hero text-white h-[150px] md:h-[220px] isolate"
              onTouchStart={(e) => { swipe.current = e.touches[0].clientX; setPaused(true); }}
              onTouchEnd={(e) => { setPaused(false); if (swipe.current == null) return; const dx = e.changedTouches[0].clientX - swipe.current; swipe.current = null; if (Math.abs(dx) > 40) setSlide((s) => (s + (dx < 0 ? 1 : -1) + slides.length) % slides.length); }}
            >
              {slides.map((b, i) => {
                const on = i === activeSlide;
                const inner = (
                  <>
                    {b.image_url && <img src={b.image_url} alt="" decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />}
                    {b.image_url && <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent" />}
                    <div className="relative min-w-0 max-w-[75%]">
                      {b.title && <p className="text-[26px] md:text-[40px] font-black leading-[1.05] tracking-tight">{b.title}</p>}
                      {b.subtitle && <p className="mt-1.5 text-[13px] md:text-base text-white/90 line-clamp-2">{b.subtitle}</p>}
                      {b.cta_label && <span className="mt-3 inline-flex h-9 px-5 items-center rounded-full bg-white text-[#5a001e] text-[13px] font-extrabold">{b.cta_label}</span>}
                    </div>
                  </>
                );
                const cls = `absolute inset-0 px-5 md:px-12 flex items-center text-left transition-opacity duration-700 ease-in-out will-change-[opacity] ${on ? "opacity-100 z-[1]" : "opacity-0 pointer-events-none"}`;
                return b.link_url
                  ? <Link key={b.id} href={b.link_url} aria-hidden={!on} tabIndex={on ? 0 : -1} className={cls}>{inner}</Link>
                  : <div key={b.id} aria-hidden={!on} className={cls}>{inner}</div>;
              })}
              {slides.length > 1 && (
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-[2] flex gap-1.5">
                  {slides.map((b, i) => <button key={b.id} aria-label={`Show advert ${i + 1}`} onClick={() => setSlide(i)} className="py-1.5"><span className={`block h-1.5 rounded-full transition-all duration-500 ${i === activeSlide ? "w-5 bg-white" : "w-1.5 bg-white/50"}`} /></button>)}
                </div>
              )}
            </div>

            {/* Deals rail */}
            {deals.length >= 2 && (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="flex items-center gap-1.5 text-[17px] font-black"><span className="text-[var(--accent)]">⚡</span> Deals</h2>
                  <button onClick={() => pickTab("deals", true)} className="text-[13px] font-bold text-[var(--accent)] press">See all</button>
                </div>
                <div data-no-swipe className="px-1.5 md:px-0 flex gap-2.5 overflow-x-auto no-scrollbar snap-x-row pb-1">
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
          </div>
        </div>

        {/* Sub-tab row: in the flow under the deals rail. Direct child of <main> so the glass runs edge to edge (like the main band and top bar); it sticks right under the category row when you scroll, and sits here at the top. */}
        <div ref={anchorRef} aria-hidden />
        <div ref={tabRef} data-no-swipe className="sticky top-[calc(var(--topbar-h,53px)+var(--shop-head-h,92px))] md:top-[var(--shop-head-h,92px)] z-30 glass-bar border-b border-[var(--glass-line)]">
          <div className="max-w-6xl mx-auto w-full px-3 md:px-6">
            <div role="tablist" aria-label="Shop sections" className="flex">
              {TABS.map((t) => (
                <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => { if (t.key !== tab) pickTab(t.key); }} className={`relative flex-1 md:flex-none md:px-6 h-11 text-[15px] text-center press ${tab === t.key ? "font-black" : "font-semibold text-gray-500"}`}>
                  {t.label}
                  <span className={`absolute bottom-0 inset-x-4 md:inset-x-6 h-[3px] rounded-full bg-[var(--accent)] transition-all ${tab === t.key ? "opacity-100" : "opacity-0"}`} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* The grid — the block that changes with the category, so it keeps the swipe/pan */}
        <div className="max-w-6xl mx-auto w-full px-3 md:px-6 pt-1">
          <SwipePane
            index={Math.max(0, CAT_KEYS.indexOf(cat))}
            count={CAT_KEYS.length}
            onIndex={(i) => pickCat(CAT_KEYS[i])}
            className="min-h-[50dvh]"
          >
            <div className="mt-3">
              {loading && items.length === 0 ? (
                <LoadingGate delay={0}><ProductGridSkeleton count={6} className="md:grid-cols-[repeat(auto-fill,200px)] md:gap-4" /></LoadingGate>
              ) : items.length === 0 ? (
                <div className="text-center py-16 px-6 text-gray-500">
                  <p className="font-bold text-[17px] text-[var(--app-text)]">{tab === "deals" ? "No deals right now" : tab === "top" ? "No rated products yet" : "Nothing here yet"}</p>
                  <p className="text-sm mt-1">{cat !== "all" ? "Try another category." : "New products appear here as stores add them."}</p>
                  {cat !== "all" && <button onClick={() => setCat("all")} className="mt-4 h-10 px-5 rounded-full bg-[var(--accent)] text-white text-sm font-bold press">Show everything</button>}
                </div>
              ) : (
                <ProductGrid className="md:grid-cols-[repeat(auto-fill,200px)] md:gap-4">
                  {items.map((p) => <ProductCard key={p.id} product={p} />)}
                </ProductGrid>
              )}
              {more && <div ref={sentinel} className="h-10" aria-hidden />}
              {loadingMore && <div className="mt-3"><ProductGridSkeleton count={2} className="md:grid-cols-[repeat(auto-fill,200px)] md:gap-4" /></div>}
              {!more && !loading && items.length > 8 && <p className="text-center text-xs text-gray-500 py-8">You have seen it all for now.</p>}
            </div>
          </SwipePane>
        </div>
      </main>
    </div>
  );
}

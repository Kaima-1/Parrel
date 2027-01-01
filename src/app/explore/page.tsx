"use client";
import { ExploreContentSkeleton } from "@/components/ui/PageSkeletons";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import PagerDots from "@/components/ui/PagerDots";
import ProductCard from "@/features/shop/ProductCard";
import ProductGrid from "@/features/shop/ProductGrid";
import ExplorePosts, { PostTab } from "@/features/explore/ExplorePosts";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { getCache, setCache } from "@/lib/cache";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import { useScrollRestore } from "@/hooks/useScrollRestore";
import { isVideoUrl } from "@/lib/social";
import { readJson, writeJson } from "@/lib/storage";

import CachedImage from "@/components/ui/CachedImage";
import { Icon } from "@/components/ui/Surface";
import { FILTER_D } from "@/components/ui/icons";
// ---------------------------------------------------------------------------------------------
// Explore
//   Under the search bar there is one row of pills: Shop, Posts, Stores, People. No heading.
//   Each pill that has several pages shows little dots (like a multi photo post on the home feed) so you can see which page you are on.
//   Swipe sideways on the content to move between the pages of the active pill:
//     Shop  -> For you, Women, Men, Jewelry, Shoes and more
//     Posts -> Trending, Latest, Following (full posts, laid out like the home feed)
// ---------------------------------------------------------------------------------------------

type Main = "shop" | "posts" | "stores" | "people";
interface PageDef { key: string; label: string }

const MAINS: { key: Main; label: string }[] = [
  { key: "shop", label: "Shop" },
  { key: "posts", label: "Posts" },
  { key: "stores", label: "Stores" },
  { key: "people", label: "People" },
];
const SHOP_PAGES: PageDef[] = [
  { key: "all", label: "All" },
  { key: "men", label: "Men" },
  { key: "women", label: "Women" },
  { key: "kids", label: "Kids" },
  { key: "accessories", label: "Accessories" },
  { key: "more", label: "More" },
];
const SHOP_CATEGORY_GROUPS: Record<string, string[]> = {
  men: ["men"],
  women: ["women", "lingerie"],
  kids: ["kids"],
  accessories: ["shoes", "bags", "jewelry"],
  more: ["sports", "holidays", "toys", "office", "beauty", "design"],
};
const POST_PAGES: PageDef[] = [{ key: "trending", label: "Trending" }, { key: "latest", label: "Latest" }, { key: "following", label: "Following" }];

const PRODUCT_SELECT = "*, stores ( name, handle, owner_id ), product_variants ( id, name, price, stock, image_url, sort_order )";
const POST_SELECT = "*, profiles ( username, display_name, avatar_url )";
const clean = (q: string) => q.replace(/[,()%*\\]/g, " ").trim();
const RECENT_KEY = "parrel:recent-searches";

interface Data { products: any[]; stores: any[]; users: any[]; posts: any[] }
const EMPTY: Data = { products: [], stores: [], users: [], posts: [] };

const uniqueById = <T extends { id: string }>(list: T[]) => Array.from(new Map(list.map((x) => [x.id, x])).values());
const normPost = (x: any) => ({ ...x, profiles: Array.isArray(x.profiles) ? x.profiles[0] : x.profiles });

// Every word typed has to appear somewhere in the item's text. This runs on the phone, so results change with every key press.
const matches = (words: string[], ...fields: (string | null | undefined | string[])[]) => {
  const hay = fields.flat().filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
};

function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length || !text) return <>{text}</>;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="bg-transparent text-blue-500 font-bold">{part}</mark> : part))}</>;
}

export default function ExplorePage() {
  const supabase = createClient();
  const router = useRouter();

  const [base, setBase] = useState<Data>(EMPTY);
  const [extra, setExtra] = useState<Data>(EMPTY); // extra matches found on the server while typing
  const [loading, setLoading] = useState(true);
  // The device cache is applied right after hydration (not during the first render) so the HTML matches the server
  useIsoLayoutEffect(() => {
    const c = getCache<Data>("explore2");
    if (c) { setBase(c); setLoading(false); }
  }, []);
  useScrollRestore("explore", !loading);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [main, setMain] = useState<Main>("shop");
  const [sub, setSub] = useState<Record<Main, number>>({ shop: 0, posts: 0, stores: 0, people: 0 });
  const [dir, setDir] = useState<"l" | "r" | "">("");
  const [flash, setFlash] = useState<{ text: string; n: number } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [brandFilter, setBrandFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const [trending, setTrending] = useState<string[]>([]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) { setQuery(q.slice(0, 80)); setMain("posts"); }
    supabase.rpc("trending_hashtags", { p_limit: 10 }).then(({ data }: any) => setTrending((data || []).map((r: any) => r.tag)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const term = clean(query);
  const words = useMemo(() => term.toLowerCase().split(/\s+/).filter(Boolean), [term]);
  const searching = words.length > 0;

  // ----- Data: browse everything once, then filter instantly while typing and top up from the server -----
  useEffect(() => {
    (async () => {
      const [p, s, u, po] = await Promise.all([
        supabase.from("products").select(PRODUCT_SELECT).eq("published", true).order("created_at", { ascending: false }).limit(200),
        supabase.from("stores").select("*").eq("published", true).limit(60),
        supabase.from("profiles").select("id, username, display_name, avatar_url, bio").limit(80),
        supabase.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(150),
      ]);
      const next: Data = { products: p.data || [], stores: s.data || [], users: u.data || [], posts: (po.data || []).map(normPost) };
      setBase(next);
      setCache("explore2", next);
      setLoading(false);
    })();
    setRecent(readJson<string[]>("local", RECENT_KEY, []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!term) { setExtra(EMPTY); return; }
    const timer = setTimeout(async () => {
      const like = `%${term}%`;
      const [p, s, u, po] = await Promise.all([
        supabase.from("products").select(PRODUCT_SELECT).eq("published", true).or(`title.ilike.${like},description.ilike.${like}`).limit(60),
        supabase.from("stores").select("*").eq("published", true).or(`name.ilike.${like},handle.ilike.${like}`).limit(30),
        supabase.from("profiles").select("id, username, display_name, avatar_url, bio").or(`username.ilike.${like},display_name.ilike.${like}`).limit(30),
        supabase.from("posts").select(POST_SELECT).ilike("content", like).order("created_at", { ascending: false }).limit(60),
      ]);
      setExtra({ products: p.data || [], stores: s.data || [], users: u.data || [], posts: (po.data || []).map(normPost) });
    }, 300);
    return () => clearTimeout(timer);
  }, [term, supabase]);

  const remember = useCallback((q: string) => {
    const t = clean(q);
    if (t.length < 2) return;
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 8);
    setRecent(next);
    writeJson("local", RECENT_KEY, next);
  }, [recent]);

  // ----- Results -----
  const results = useMemo(() => {
    if (!searching) return base;
    const products = uniqueById([...base.products.filter((p) => matches(words, p.title, p.description, p.brand, p.tags, categoryLabel(p.category), p.stores?.name)), ...extra.products]);
    const stores = uniqueById([...base.stores.filter((s) => matches(words, s.name, s.handle, s.description)), ...extra.stores]);
    const users = uniqueById([...base.users.filter((u) => matches(words, u.username, u.display_name, u.bio)), ...extra.users]);
    const posts = uniqueById([...base.posts.filter((p) => matches(words, p.content, p.profiles?.username)), ...extra.posts]);
    return { products, stores, users, posts };
  }, [base, extra, searching, words]);

  const availableBrands = useMemo(
    () => Array.from(new Set(results.products.map((p) => String(p.brand || "").trim()).filter(Boolean))).sort(),
    [results.products],
  );
  const filteredProducts = useMemo(() => results.products.filter((product) => {
    const price = Number(product.price ?? product.product_variants?.[0]?.price ?? NaN);
    if (brandFilter !== "all" && String(product.brand || "") !== brandFilter) return false;
    if (minPrice !== "" && (!Number.isFinite(price) || price < Number(minPrice))) return false;
    if (maxPrice !== "" && (!Number.isFinite(price) || price > Number(maxPrice))) return false;
    if (inStockOnly && !(product.product_variants || []).some((variant: any) => Number(variant.stock || 0) > 0)) return false;
    return true;
  }), [results.products, brandFilter, minPrice, maxPrice, inStockOnly]);

  const productsByCat = useMemo(() => {
    const map: Record<string, any[]> = { all: filteredProducts };
    for (const page of SHOP_PAGES) {
      if (page.key === "all") continue;
      const categoryKeys = SHOP_CATEGORY_GROUPS[page.key] || [];
      map[page.key] = filteredProducts.filter((product) => categoryKeys.includes(String(product.category || "")));
    }
    return map;
  }, [filteredProducts]);

  // While searching, a category with no matches drops out of the dots, so every page you can swipe to has something on it
  const pages: Record<Main, PageDef[]> = useMemo(() => ({
    shop: searching ? SHOP_PAGES.filter((p) => p.key === "all" || (productsByCat[p.key]?.length || 0) > 0) : SHOP_PAGES,
    posts: POST_PAGES,
    stores: [{ key: "stores", label: "Stores" }],
    people: [{ key: "people", label: "People" }],
  }), [searching, productsByCat]);

  const list = pages[main];
  const idx = Math.min(sub[main], list.length - 1);
  const page = list[idx];

  const counts: Record<Main, number> = { shop: results.products.length, posts: results.posts.length, stores: results.stores.length, people: results.users.length };

  // When a search has nothing in the pill you are on but does in another, say so with one tap to go there
  const elsewhere = searching ? MAINS.find((m) => m.key !== main && counts[m.key] > 0 && counts[main] === 0) : undefined;

  const go = (to: number, announce = true) => {
    const clamped = Math.max(0, Math.min(list.length - 1, to));
    if (clamped === idx) return;
    setDir(clamped > idx ? "r" : "l");
    setSub((s) => ({ ...s, [main]: clamped }));
    window.scrollTo({ top: 0 });
    if (announce) setFlash({ text: list[clamped].label, n: Date.now() });
  };
  const switchMain = (m: Main) => {
    if (m === main) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setDir("");
    setMain(m);
    window.scrollTo({ top: 0 });
  };

  // Keep the page index valid when the list shrinks (for example while typing a search)
  useEffect(() => { setSub((s) => (s[main] > list.length - 1 ? { ...s, [main]: Math.max(0, list.length - 1) } : s)); }, [list.length, main]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 1300); return () => clearTimeout(t); }, [flash]);

  // ----- Swipe sideways: the content follows the finger, then the next page slides in -----
  const body = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; lock: "h" | "v" | null; dx: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if (list.length < 2) return;
    // Rows that scroll sideways on their own (and inputs) keep their gesture
    if ((e.target as HTMLElement).closest("[data-no-swipe]")) { touch.current = null; return; }
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: null, dx: 0 };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const t = touch.current;
    if (!t) return;
    const dx = e.touches[0].clientX - t.x, dy = e.touches[0].clientY - t.y;
    if (!t.lock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) t.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? "h" : "v";
    if (t.lock !== "h") return;
    const edge = (dx > 0 && idx === 0) || (dx < 0 && idx === list.length - 1);
    t.dx = dx;
    if (body.current) { body.current.style.transition = "none"; body.current.style.transform = `translateX(${edge ? dx * 0.18 : dx * 0.55}px)`; }
  };
  const onTouchEnd = () => {
    const t = touch.current;
    touch.current = null;
    if (body.current) { body.current.style.transition = "transform .18s ease-out"; body.current.style.transform = "translateX(0)"; }
    if (t?.lock === "h" && Math.abs(t.dx) > 70) go(idx + (t.dx < 0 ? 1 : -1));
  };

  // ----- Pieces -----
  const storeCard = (s: any) => (
    <Link key={s.id} href={`/store/${s.handle}`} className="flex items-center gap-3 p-3.5 bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 active:scale-[0.98] transition min-w-0">
      <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">
        {s.logo_url ? <CachedImage src={s.logo_url} alt="" className="w-full h-full object-cover" /> : s.name?.charAt(0)}
      </div>
      <div className="min-w-0 flex-1"><p className="font-bold truncate"><Highlight text={s.name} words={words} /></p><p className="text-xs text-gray-500 truncate">@{s.handle}</p></div>
      <span className="h-8 px-3.5 rounded-full bg-gray-100 dark:bg-white/10 text-xs font-semibold flex items-center shrink-0">Visit</span>
    </Link>
  );

  const personRow = (u: any) => (
    <Link key={u.id} href={`/user/${u.username}`} className="flex items-center gap-3 px-4 min-h-[68px] border-b border-gray-100 dark:border-gray-800 last:border-0 active:bg-gray-50 dark:active:bg-white/5">
      <Avatar url={u.avatar_url} name={u.username} size={46} />
      <div className="min-w-0 flex-1"><p className="font-bold truncate"><Highlight text={u.display_name || u.username} words={words} /></p><p className="text-sm text-gray-500 truncate">@<Highlight text={u.username} words={words} /></p></div>
    </Link>
  );

  // Instagram style grid: three columns, with a large tile now and then (alternating sides)

  const empty = (text: string) => <div className="text-center py-16 px-6 text-gray-500">{text}</div>;

  const content = () => {
    if (loading) return <ExploreContentSkeleton kind={main} />;
    if (elsewhere) {
      return (
        <div className="text-center py-14 px-6">
          <p className="font-bold text-lg">Nothing in {MAINS.find((m) => m.key === main)?.label} for &ldquo;{term}&rdquo;</p>
          <button onClick={() => switchMain(elsewhere.key)} className="mt-4 h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold text-sm">See {counts[elsewhere.key]} in {elsewhere.label}</button>
        </div>
      );
    }
    if (main === "shop") {
      const items = productsByCat[page.key] || [];
      if (items.length === 0) return empty(searching ? `No products match "${term}".` : page.key === "all" ? "No products yet." : `Nothing in ${page.label} yet.`);
      return <ProductGrid className="-mx-2.5 md:mx-0">{items.map((p) => <ProductCard key={p.id} product={p} />)}</ProductGrid>;
    }
    if (main === "posts") {
      return <ExplorePosts posts={results.posts} tab={page.key as PostTab} emptyText={searching ? `No posts match "${term}".` : "No posts yet."} />;
    }
    if (main === "stores") return results.stores.length ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{results.stores.map(storeCard)}</div> : empty(searching ? `No stores match "${term}".` : "No stores yet.");
    return results.users.length ? <div className="bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">{results.users.map(personRow)}</div> : empty(searching ? `No people match "${term}".` : "No people yet.");
  };

  const showSuggestions = focused && !searching;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 px-4 sm:px-5 lg:px-8 2xl:px-10 pb-24 md:pb-8 w-full min-w-0 overflow-x-clip">
        <div className="sticky top-[var(--topbar-h,53px)] md:top-0 z-40 glass-strong pt-2 pb-2 -mx-4 px-4 md:-mx-1 md:px-1">
          {/* Search */}
          <div className="relative">
            <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="search"
              enterKeyHint="search"
              placeholder="Search Parrel"
              aria-label="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              onKeyDown={(e) => { if (e.key === "Enter") { remember(query); (e.target as HTMLInputElement).blur(); } }}
              className="w-full bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-full pl-12 pr-12 h-12 text-[16px] focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm transition-colors [&::-webkit-search-cancel-button]:hidden"
            />
            {query && <button onMouseDown={(e) => e.preventDefault()} onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-gray-400 active:bg-gray-100 dark:active:bg-white/10"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>}
          </div>

          {/* Pills. The dots inside the active pill show which page of it you are on. */}
          <div role="tablist" data-no-swipe className="flex gap-2 mt-0.5 pt-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
            {MAINS.map((m) => {
              const active = main === m.key;
              return (
                <button
                  key={m.key}
                  role="tab"
                  aria-selected={active}
                  aria-label={active && pages[m.key].length > 1 ? `${m.label}, page ${idx + 1} of ${pages[m.key].length}: ${page.label}` : m.label}
                  onClick={() => switchMain(m.key)}
                  className={`relative h-12 min-w-[84px] px-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${active ? "bg-[var(--accent)] text-white" : "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300"}`}
                >
                  <span className={`text-sm font-semibold leading-none whitespace-nowrap transition-transform duration-300 ease-out ${active && pages[m.key].length > 1 ? "-translate-y-[5px]" : ""}`}>{m.label}</span>
                  
                  <span className={`absolute inset-x-0 bottom-[7px] flex justify-center transition-opacity duration-300 ${active && pages[m.key].length > 1 ? "opacity-100" : "opacity-0"}`}>
                    <PagerDots count={pages[m.key].length} index={idx} active={active} tone={active ? "auto" : "dark"} />
                  </span>
                </button>
              );
            })}
          </div>
          {/* Desktop: the sub tabs stay up here with the search. One row that scrolls sideways, labels never wrap, the active one slides into view. */}
          {pages[main].length > 1 && (
            <div className="block relative mt-2.5">
              <div
                role="tablist"
                data-no-swipe
                aria-label={`${MAINS.find((m) => m.key === main)?.label} sections`}
                ref={(el) => { const a = el?.querySelector<HTMLElement>('[aria-selected="true"]'); if (el && a && el.scrollWidth > el.clientWidth) el.scrollTo({ left: a.offsetLeft - el.clientWidth / 2 + a.clientWidth / 2, behavior: "smooth" }); }}
                className={`flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth ${main === "shop" ? "justify-between md:grid md:grid-cols-6 md:gap-3 md:overflow-visible md:pr-0" : "md:justify-start"}`}
              >
                {pages[main].map((pg, i) => (
                  <button
                    key={pg.key}
                    role="tab"
                    aria-selected={i === idx}
                    onClick={() => go(i)}
                    className={`h-10 min-w-[72px] px-3 rounded-full text-[13px] lg:text-sm font-semibold whitespace-nowrap shrink-0 transition-all border ${main === "shop" ? "flex-1 md:w-full md:min-w-0" : "md:flex-none"} ${i === idx ? "bg-[var(--accent)] text-white border-transparent shadow-md shadow-[color:var(--accent)]/25" : "bg-white dark:bg-[#0A084B] border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600"}`}
                  >{pg.label}</button>
                ))}
              </div>
              <div aria-hidden className="pointer-events-none absolute right-0 inset-y-0 w-12 bg-gradient-to-l from-[var(--app-bg)] to-transparent" />
            </div>
          )}
          <span className="sr-only" aria-live="polite">{page?.label}</span>
          {main === "shop" && (
            <div className="mt-2">
              <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-label={filtersOpen ? "Hide filters" : "Show filters"} className="inline-flex h-10 items-center gap-2 rounded-full border border-gray-200 dark:border-gray-700 px-4 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                <Icon d={FILTER_D} className="w-4 h-4" />
                Filters <span aria-hidden className={`transition-transform duration-200 ${filtersOpen ? "rotate-180" : ""}`}>⌄</span>
                {(brandFilter !== "all" || minPrice || maxPrice || inStockOnly) && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
              </button>
              {filtersOpen && (
                <div className="mt-2 grid gap-3 rounded-2xl border border-[var(--card-edge)] bg-[var(--app-bg)] p-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold text-gray-500">Brand
                    <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} className="ui-field mt-1 h-10 w-full !rounded-xl !py-0 text-sm">
                      <option value="all">All brands</option>
                      {availableBrands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-gray-500">Minimum price
                    <input type="number" min="0" inputMode="numeric" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="No minimum" className="ui-field mt-1 h-10 w-full !rounded-xl !py-0 text-sm" />
                  </label>
                  <label className="text-xs font-semibold text-gray-500">Maximum price
                    <input type="number" min="0" inputMode="numeric" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="No maximum" className="ui-field mt-1 h-10 w-full !rounded-xl !py-0 text-sm" />
                  </label>
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /> In stock only</label>
                    <button type="button" onClick={() => { setBrandFilter("all"); setMinPrice(""); setMaxPrice(""); setInStockOnly(false); }} className="text-xs font-bold text-[var(--accent)] underline">Clear</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent searches and categories appear when the field is tapped and empty */}
          {showSuggestions && (
            <div className="absolute left-4 right-4 md:left-1 md:right-1 mt-2 bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl shadow-xl p-3 anim-pop z-50" onMouseDown={(e) => e.preventDefault()}>
              {recent.length > 0 && (
                <>
                  <div className="flex items-center justify-between px-1 pb-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Recent</p>
                    <button onClick={() => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ } }} className="h-8 px-3 rounded-full text-xs font-semibold text-blue-500 active:bg-blue-500/10">Clear</button>
                  </div>
                  <div className="flex flex-wrap gap-2 pb-3">
                    {recent.map((r) => <button key={r} onClick={() => setQuery(r)} className="h-9 px-4 rounded-full bg-gray-100 dark:bg-white/10 text-sm font-medium">{r}</button>)}
                  </div>
                </>
              )}
              {trending.length > 0 && (
                <>
                  <p className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1 pb-1.5">Trending this week</p>
                  <div className="flex flex-wrap gap-2 pb-3">
                    {trending.map((t) => <button key={t} onClick={() => { setMain("posts"); setQuery(`#${t}`); setFocused(false); window.scrollTo({ top: 0 }); }} className="h-9 px-4 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-sm font-semibold">#{t}</button>)}
                  </div>
                </>
              )}
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1 pb-1.5">Try a category</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.slice(0, 8).map((c) => <button key={c.key} onClick={() => { setMain("shop"); setSub((s) => ({ ...s, shop: SHOP_PAGES.findIndex((p) => p.key === c.key) })); setQuery(""); setFocused(false); window.scrollTo({ top: 0 }); }} className="h-9 px-4 rounded-full border border-gray-200 dark:border-gray-700 text-sm font-medium">{c.short || c.label}</button>)}
              </div>
            </div>
          )}
        </div>

        {/* The page name shows for a moment after a swipe, then fades */}
        {flash && (
          <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[calc(var(--topbar-h,53px)+8.5rem)] md:top-40 z-[45]">
            <span key={flash.n} className="anim-label h-8 px-4 rounded-full bg-black/80 dark:bg-white/90 text-white dark:text-black text-xs font-semibold flex items-center shadow-lg">{flash.text}</span>
          </div>
        )}

        <div ref={body} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} style={{ touchAction: "pan-y" }} className="mt-3 min-h-[60dvh]">
          <div key={`${main}-${page?.key}`} className={dir === "r" ? "anim-from-right" : dir === "l" ? "anim-from-left" : "anim-fade"}>
            {content()}
          </div>
        </div>

        {/* Desktop has no swipe, so the pages get arrows */}
        {list.length > 1 && (
          <div className="hidden items-center justify-center gap-3 mt-8">
            <button onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous page" className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] flex items-center justify-center disabled:opacity-30"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
            <span className="min-w-[160px] text-center text-sm font-semibold">{page.label}</span>
            <button onClick={() => go(idx + 1)} disabled={idx === list.length - 1} aria-label="Next page" className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] flex items-center justify-center disabled:opacity-30"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" /></svg></button>
          </div>
        )}
      </main>
    </div>
  );
}

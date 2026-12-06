"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { StorePageSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ShareModal from "@/components/ui/ShareModal";
import ProductCard from "@/features/shop/ProductCard";
import { CATEGORIES } from "@/lib/categories";
import { haptics } from "@/lib/haptics";
import Stars from "@/components/ui/Stars";
import Avatar from "@/components/ui/Avatar";
import { trackView } from "@/lib/track";
import MediaViewer from "@/features/chat/media/MediaViewer";
import type { Attachment } from "@/features/chat/media/types";
import { isVideoUrl, setFollow, getFollowingIds } from "@/lib/social";
import { confirmUnfollow } from "@/lib/confirm";
import CachedImage from "@/components/ui/CachedImage";
import StoreBanner, { storeSlides } from "@/features/shop/StoreBanner";
import { formatPrice, productImages } from "@/lib/format";
import FollowPill from "@/components/ui/FollowPill";
import { useSwipeTabs, useTabSlide } from "@/lib/useSwipeTabs";
import SuggestToggle from "@/components/ui/SuggestToggle";
import StoreSearch from "@/features/shop/StoreSearch";
import AnchoredMenu from "@/components/ui/AnchoredMenu";
import { useOnlineUsers } from "@/lib/presence";

type Sort = "recommended" | "newest" | "price_asc" | "price_desc";
type Tab = "home" | "items" | "deals" | "reviews";
const onSale = (p: any) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
// One size for every product card in the store (New arrivals, You may also like, Items, Deals). Only the Deals row on Home is smaller.
const RAIL_ITEM = "shrink-0 w-[calc(50%-5px)] md:w-[200px] snap-start";
const GRID = "grid grid-cols-2 md:grid-cols-[repeat(auto-fill,200px)] gap-2.5 md:gap-4 auto-rows-fr";
const pct = (p: any) => Math.round((1 - Number(p.price) / Number(p.compare_at_price)) * 100);

export default function StoreContent() {
  const params = useParams();
  const handle = params.handle as string;
  const router = useRouter();
  const supabase = createClient();

  const [store, setStore] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recommended");
  const [reviews, setReviews] = useState<any[] | null>(null);
  const productById = useMemo(() => Object.fromEntries(products.map((p: any) => [p.id, p])) as Record<string, any>, [products]);
  const [sharing, setSharing] = useState(false);
  const [reviewViewer, setReviewViewer] = useState<{ items: Attachment[]; start: number } | null>(null);
  const [cat, setCat] = useState("");
  const [tab, setTab] = useState<Tab>("home");
  const swipeRef = useRef<HTMLElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const stuckRef = useRef(false);
  const insetRef = useRef(0);
  const [stuck, setStuck] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const TAB_ORDER: Tab[] = ["home", "items", "deals", "reviews"];
  // Lifts the tab row to the top of the screen (smoothly), so the section under it is what you see
  const raiseTabs = (smooth = true) => setTimeout(() => {
    const a = anchorRef.current;
    if (!a) return;
    const y = a.getBoundingClientRect().top + window.scrollY - insetRef.current;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" });
  }, 50);
  const settle = () => { if (stuckRef.current) raiseTabs(false); };
  useSwipeTabs(swipeRef, () => { setTab((t) => TAB_ORDER[Math.max(0, TAB_ORDER.indexOf(t) - 1)]); settle(); }, () => { setTab((t) => TAB_ORDER[Math.min(3, TAB_ORDER.indexOf(t) + 1)]); settle(); });
  useTabSlide(swipeRef, TAB_ORDER.indexOf(tab));
  const [meId, setMeId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggested, setSuggested] = useState<any[] | null>(null);
  const [hiddenStores, setHiddenStores] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState("");
  const online = useOnlineUsers();

  // The glass strip over the status bar only appears once the tab row has reached the top, so the banner touches the top of the screen
  useEffect(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px)";
    document.body.appendChild(probe);
    insetRef.current = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    probe.remove();
    let raf = 0;
    const check = () => {
      raf = 0;
      const a = anchorRef.current;
      if (!a) return;
      const now = a.getBoundingClientRect().top <= insetRef.current + 1;
      if (now !== stuckRef.current) { stuckRef.current = now; setStuck(now); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener("scroll", onScroll, { passive: true });
    check();
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [loading]);

  useEffect(() => {
    if (!handle) return;
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      const { data: storeData } = await supabase.from("stores").select("*").eq("handle", handle).maybeSingle();
      if (storeData) {
        setStore(storeData);
        trackView(supabase, "store", storeData.id);
        setIsOwner(!!user && user.id === storeData.owner_id);
        setMeId(user?.id ?? null);
        if (user) getFollowingIds(supabase, user.id).then((ids) => { setMyFollowing(ids); setIsFollowing(ids.includes(storeData.owner_id)); }).catch(() => {});
        const { data } = await supabase
          .from("products")
          .select("*, product_variants ( id )")
          .eq("store_id", storeData.id)
          .eq("published", true)
          .order("created_at", { ascending: false });
        setProducts((data || []).map((p: any) => ({ ...p, stores: { name: storeData.name, handle: storeData.handle, owner_id: storeData.owner_id } })));
      }
      setLoading(false);
    })();
  }, [handle, supabase]);

  useEffect(() => {
    const open = () => setMenu(true);
    window.addEventListener("parrel:profile-more", open);
    return () => window.removeEventListener("parrel:profile-more", open);
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => (!q || p.title?.toLowerCase().includes(q)) && (!cat || p.category === cat));
    if (sort === "newest") return [...list].sort((a, b) => +new Date(b.created_at || 0) - +new Date(a.created_at || 0));
    if (sort === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    return [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  }, [products, query, sort, cat]);
  const cats = useMemo(() => CATEGORIES.filter((c) => products.some((p) => p.category === c.key)), [products]);

  // Reviews of everything this store sells, loaded the first time the tab opens
  useEffect(() => {
    if (tab !== "reviews" || reviews !== null || loading) return;
    if (products.length === 0) { setReviews([]); return; }
    (async () => {
      const { data } = await supabase.from("product_reviews").select("*, profiles ( id, username, display_name, avatar_url )").in("product_id", products.map((p: any) => p.id)).order("created_at", { ascending: false }).limit(60);
      setReviews(data || []);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, products, reviews, loading]);

  const words = query.trim().toLowerCase();
  const reviewsShown = reviews && words
    ? reviews.filter((r) => `${r.title || ""} ${r.body || ""} ${productById[r.product_id]?.title || ""}`.toLowerCase().includes(words))
    : reviews;

  if (loading) return <LoadingGate><StorePageSkeleton /></LoadingGate>;
  if (!store) return <div className="p-8 text-center text-gray-500 min-h-screen bg-[var(--app-bg)]">Store not found.</div>;

  const verified = store.verification_status === "approved";
  const featured = products.filter((p) => p.featured);
  const newest = [...products].sort((a, b) => +new Date(b.created_at || 0) - +new Date(a.created_at || 0)).slice(0, 8);
  const toggleFollow = async () => {
    if (!meId) return router.push("/login");
    if (followBusy || isOwner) return;
    const was = isFollowing;
    if (was && !(await confirmUnfollow(store.name))) return;
    haptics.select();
    setFollowBusy(true); setIsFollowing(!was);
    try { await setFollow(supabase, meId, store.owner_id, !was); } catch { setIsFollowing(was); } finally { setFollowBusy(false); }
  };
  // Suggested stores: other stores that sell the same kinds of products as this one
  const loadSuggested = async () => {
    try {
      const cats = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
      let q = supabase.from("products").select("store_id, category").eq("published", true).neq("store_id", store.id).limit(400);
      if (cats.length) q = q.in("category", cats);
      const { data } = await q;
      const score: Record<string, number> = {};
      (data || []).forEach((r: any) => { score[r.store_id] = (score[r.store_id] || 0) + 1; });
      const ids = Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 16).map((e) => e[0]);
      if (!ids.length) return setSuggested([]);
      const { data: rows } = await supabase.from("stores").select("id, name, handle, logo_url, owner_id, published").in("id", ids);
      const byId = Object.fromEntries((rows || []).map((r: any) => [r.id, r]));
      setSuggested(ids.map((i) => byId[i]).filter((r: any) => r && r.published !== false && r.owner_id !== meId).slice(0, 12));
    } catch { setSuggested([]); }
  };
  const toggleSuggest = () => { haptics.select(); setSuggestOpen((v) => !v); if (suggested === null) loadSuggested(); };
  const followOwner = async (ownerId: string) => {
    if (!meId) return router.push("/login");
    haptics.select();
    const was = myFollowing.includes(ownerId);
    setMyFollowing((p) => (was ? p.filter((x) => x !== ownerId) : [...p, ownerId]));
    try { await setFollow(supabase, meId, ownerId, !was); } catch { setMyFollowing((p) => (was ? [...p, ownerId] : p.filter((x) => x !== ownerId))); }
  };
  const deals = products.filter(onSale);
  const dealsVisible = deals.filter((p) => !query.trim() || p.title?.toLowerCase().includes(query.trim().toLowerCase()));
  const alsoLike = [...products].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || +new Date(b.created_at || 0) - +new Date(a.created_at || 0));
  const bannerSlides = storeSlides(store);
  const goItems = (key = "") => { setCat(key); setTab("items"); haptics.select(); raiseTabs(); };
  const pickCategory = (key: string) => { setQuery(""); setCat(key); setTab("items"); setSearchOpen(false); raiseTabs(); };
  const submitSearch = () => { setCat(""); setTab("items"); setSearchOpen(false); raiseTabs(); };
  const rail = (list: any[]) => (
    <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 snap-x">
      {list.map((p) => <div key={p.id} className={RAIL_ITEM}><ProductCard product={p} showStore={false} /></div>)}
    </div>
  );
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main ref={swipeRef} className="relative flex-1 min-w-0 pb-24 md:pb-8">
        {/* Back button on the banner (cart and bell come from the Navbar), exactly like a profile */}
        <div className="md:hidden absolute z-[60] left-3" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)" }}>
          <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label="Back" className="glass-circle">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
          </button>
        </div>
        <div className="relative">
          {/* Same layout as a profile: the banner fades into the page, half of the logo sits on it, the name goes right under it */}
          <div className="relative">
            <div className="banner-fade relative h-[calc(11.5rem+env(safe-area-inset-top,0px))] md:h-60 w-full bg-[#5a001e] dark:bg-gradient-to-br dark:from-[#5a001e] dark:to-[#0A084B] overflow-hidden">
              {store.banner_url && <CachedImage src={store.banner_url} alt="" priority className="w-full h-full object-cover" />}
              <span aria-hidden className="md:hidden absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent pointer-events-none" />
            </div>
            <div className="absolute inset-x-0 bottom-0 pointer-events-none">
              <div className="max-w-4xl mx-auto px-4 md:px-8">
                <div className="relative inline-block translate-y-1/2 rounded-[24px] bg-[var(--app-bg)] p-[2px]">
                  <div className="w-[96px] h-[96px] rounded-[22px] bg-white dark:bg-[#0A084B] overflow-hidden flex items-center justify-center text-4xl font-black text-[var(--accent)]">
                    {store.logo_url ? <CachedImage src={store.logo_url} alt="" priority className="w-full h-full object-cover" /> : store.name?.charAt(0)?.toUpperCase() || "S"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Search: a glass button on the banner, on the same row as the cart, just to the left of it */}
          <button
            onClick={() => { haptics.select(); setSearchOpen(true); }}
            aria-label={`Search in ${store.name}`}
            className="glass-circle absolute z-[60] md:!top-4 md:!right-4"
            style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)", right: meId ? "calc(0.75rem + 148px + 8px)" : "0.75rem" }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
          </button>

          {/* Name row: starts right under the banner, beside the lower half of the logo */}
          <div className="max-w-4xl mx-auto pl-[132px] pr-4 md:pl-[156px] md:pr-8 pt-2 min-h-[56px]">
            <h1 className="text-[22px] md:text-[26px] leading-tight font-bold flex items-center gap-1.5 min-w-0"><span className="truncate">{store.name}</span>{verified && <span title="Verified store" aria-label="Verified store" className="inline-flex w-5 h-5 rounded-full bg-sky-500 text-white items-center justify-center shrink-0"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></span>}</h1>
            <p className="text-[14px] md:text-[15px] leading-tight text-gray-500 dark:text-gray-400 truncate">@{store.handle}</p>
          </div>

          <div className="max-w-4xl mx-auto px-4 md:px-8 pt-3">
            {store.location && (
              <div className="inline-flex items-center gap-1.5 h-8 px-3 mb-2.5 max-w-full rounded-full ui-glass text-[13px] font-semibold">
                <svg className="w-4 h-4 shrink-0 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                <span className="truncate">{store.location}</span>
              </div>
            )}
            <p className="text-gray-800 dark:text-gray-200 max-w-lg whitespace-pre-wrap break-words mb-4">{store.description || "No description yet."}</p>
            <div className="flex items-center gap-x-4 mb-4 text-sm">
              <div className="flex gap-1 py-2 whitespace-nowrap"><span className="font-bold">{products.length}</span><span className="text-gray-500 dark:text-gray-400">{products.length === 1 ? "Product" : "Products"}</span></div>
            </div>
            <div className={`flex items-center gap-1.5 mb-3 ${isOwner ? "flex-wrap" : ""}`}>
              {isOwner ? (
                <>
                  <Link href="/dashboard" className="ui-btn !shadow-[0_4px_10px_-9px_var(--accent)] h-10 px-4 text-sm press">Manage store</Link>
                </>
              ) : (
                <>
                  <FollowPill mode="text" on={isFollowing} busy={followBusy} onClick={toggleFollow} />
                  <SuggestToggle open={suggestOpen} onClick={toggleSuggest} label={suggestOpen ? "Hide suggested stores" : "Show suggested stores"} />
                </>
              )}
            </div>
            {store.vacation_mode && <p className="mb-3 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-4 py-3">This store is on a break. You can browse, but orders are paused.</p>}
            {store.announcement && <p className="mb-3 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] dark:text-pink-200 text-sm px-4 py-3 whitespace-pre-wrap break-words">{store.announcement}</p>}

            {/* Suggested stores drop down */}
            {!isOwner && (
              <div aria-hidden={!suggestOpen} className={`grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${suggestOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"}`}>
                <div className="overflow-hidden min-h-0">
                  <p className="text-[15px] font-bold mt-1 mb-2.5">Suggested stores</p>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0 pb-3">
                    {suggested === null ? (
                      Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton shrink-0 w-[140px] h-[172px] rounded-[22px]" />)
                    ) : suggested.filter((u) => !hiddenStores.includes(u.id) && !myFollowing.includes(u.owner_id)).length === 0 ? (
                      <p className="text-sm text-gray-500 dark:text-gray-400 py-4">No suggestions yet.</p>
                    ) : suggested.filter((u) => !hiddenStores.includes(u.id) && !myFollowing.includes(u.owner_id)).map((u) => (
                      <div key={u.id} className="snap-start shrink-0 w-[140px] h-[172px] rounded-[22px] ui-glass px-2.5 pt-2 pb-2 flex flex-col items-center relative">
                        <button onClick={() => setHiddenStores((h) => [...h, u.id])} aria-label="Dismiss" className="absolute top-1.5 right-1.5 z-10 w-6 h-6 flex items-center justify-center text-gray-500 dark:text-gray-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <Link href={`/store/${u.handle}`} className="relative block">
                          <span className="w-20 h-20 rounded-[20px] bg-white dark:bg-[#0A084B] overflow-hidden flex items-center justify-center text-3xl font-black text-[var(--accent)]">
                            {u.logo_url ? <CachedImage src={u.logo_url} alt="" className="w-full h-full object-cover" /> : u.name?.charAt(0)?.toUpperCase() || "S"}
                          </span>
                          {online.has(u.owner_id) && <span aria-label="Active now" className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-emerald-500 border-[3px] border-[var(--app-bg)]" />}
                        </Link>
                        <p className="mt-1 w-full text-center text-[13.5px] leading-[18px] font-bold truncate">{u.name}</p>
                        <p className="w-full text-center text-[12px] leading-4 text-gray-500 dark:text-gray-400 truncate mb-1.5">Suggested{online.has(u.owner_id) ? " · Active" : ""}</p>
                        <div className="w-full flex justify-center mt-auto"><FollowPill block mode="text" on={myFollowing.includes(u.owner_id)} onClick={() => followOwner(u.owner_id)} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tabs stay glued to the top while the page scrolls */}
        {stuck && <div aria-hidden className="md:hidden fixed top-0 inset-x-0 z-[41] glass-bar pointer-events-none h-[env(safe-area-inset-top,0px)]" />}
        <div ref={anchorRef} aria-hidden />
        <div className="sticky top-[env(safe-area-inset-top,0px)] md:top-0 z-40 glass-bar mt-1">
          <div className="max-w-5xl mx-auto px-3 md:px-8">
            <div className="flex" role="tablist" aria-label="Store sections">
              {([["home", "Home"], ["items", "Items"], ["deals", "Deals"], ["reviews", "Reviews"]] as [Tab, string][]).map(([t, label]) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => { haptics.select(); setTab(t); settle(); }} className={`flex-1 md:flex-none md:px-8 h-11 text-[15px] font-bold relative ${tab === t ? "text-[var(--app-text)]" : "text-gray-400"}`}>
                  {label}{tab === t && <span className="absolute bottom-0 inset-x-8 h-[3px] rounded-full bg-[var(--accent)]" />}
                </button>
              ))}
            </div>
            {words && tab !== "home" && (
              <div className="pt-1.5 pb-1">
                <span className="inline-flex items-center gap-1 h-8 pl-3.5 pr-1 rounded-full ui-glass text-[13px] font-bold max-w-full">
                  <span className="truncate">Results for &quot;{query.trim()}&quot;</span>
                  <button onClick={() => setQuery("")} aria-label="Clear search" className="w-6 h-6 rounded-full grid place-items-center text-gray-500 dark:text-gray-400"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} d="M6 18L18 6M6 6l12 12" /></svg></button>
                </span>
              </div>
            )}
            {tab === "items" && (
              <div className="pt-1 pb-2 space-y-2">
                <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                  {([["recommended", "Recommended"], ["newest", "Newest"], ["price_asc", "Price: low"], ["price_desc", "Price: high"]] as [Sort, string][]).map(([k, label]) => (
                    <button key={k} onClick={() => setSort(k)} className={`h-8 text-[14px] whitespace-nowrap shrink-0 ${sort === k ? "font-extrabold text-[var(--app-text)]" : "font-medium text-gray-400"}`}>{label}</button>
                  ))}
                </div>
                {cats.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {[{ key: "", label: "All" }, ...cats.map((c) => ({ key: c.key, label: c.short || c.label }))].map((c) => (
                      <button key={c.key} onClick={() => setCat(c.key)} className={`h-8 px-3.5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 ${cat === c.key ? "bg-[var(--accent)] text-white" : "bg-black/[0.06] dark:bg-white/10"}`}>{c.label}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div data-tab-panel className="max-w-5xl mx-auto px-4 md:px-8 overflow-x-clip">

          {tab === "home" && (
            <div className="pt-3 space-y-6">
              {bannerSlides.length > 0 && <div className="-mx-2.5 md:mx-0"><StoreBanner slides={bannerSlides} onOpen={(t) => { haptics.select(); setTab(t); raiseTabs(); }} /></div>}
              {products.length === 0 && <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 p-10 text-center rounded-3xl"><p className="text-gray-500">This store hasn&apos;t added any products yet.</p></div>}
              {deals.length > 0 && (
                <section>
                  <div className="flex items-center justify-between mb-2.5"><h2 className="flex items-center gap-1.5 text-[17px] font-black"><span className="text-[var(--accent)]">⚡</span> Deals</h2><button onClick={() => { haptics.select(); setTab("deals"); raiseTabs(); }} className="text-[13px] font-bold text-[var(--accent)] press">See all</button></div>
                  <div className="-mx-4 px-4 md:mx-0 md:px-0 flex gap-2.5 overflow-x-auto no-scrollbar snap-x pb-1">
                    {deals.slice(0, 12).map((p) => (
                      <Link key={p.id} href={`/product/${p.id}`} className="w-[132px] md:w-[170px] shrink-0 snap-start press">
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
              {newest.length > 0 && <section><div className="flex items-center justify-between mb-2.5"><h2 className="font-extrabold text-[17px]">New arrivals</h2><button onClick={() => goItems()} className="text-[13px] font-bold text-[var(--accent)]">See all</button></div>{rail(newest)}</section>}
              {alsoLike.length > 0 && (
                <section className="cv-auto">
                  <h2 className="font-extrabold text-[17px] mb-2.5">You may also like</h2>
                  <div className={GRID}>
                    {alsoLike.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === "deals" && (
            <div className="pt-3">
              {dealsVisible.length === 0 ? (
                <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 p-10 text-center rounded-3xl"><p className="text-gray-500">{deals.length === 0 ? "No deals right now." : "No deals match your search."}</p></div>
              ) : (
                <div className={GRID}>
                  {dealsVisible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
                </div>
              )}
            </div>
          )}

          {tab === "items" && (
            <div className="pt-2">
              {visible.length === 0 ? (
                <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 p-10 text-center rounded-3xl"><p className="text-gray-500">{products.length === 0 ? "This store hasn't added any products yet." : "No products match your search."}</p></div>
              ) : (
                <div className={GRID}>
                  {visible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
                </div>
              )}
            </div>
          )}

          {tab === "reviews" && (
            <div className="pt-4 pb-6 max-w-2xl">
              {reviewsShown === null ? (
                <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="space-y-2"><div className="flex items-center gap-3"><div className="skeleton w-10 h-10 rounded-full" /><div className="skeleton h-4 w-32" /></div><div className="skeleton h-3.5 w-[85%]" /><div className="skeleton h-3.5 w-[60%]" /></div>)}</div>
              ) : reviewsShown.length === 0 ? (
                <p className="text-center text-gray-500 py-12">{words ? "No reviews match your search." : "No reviews yet."}</p>
              ) : (
                <>
                  <div className="flex items-center gap-4 pb-4 mb-2 border-b border-[var(--glass-line)]">
                    <span className="text-[40px] font-black leading-none">{(reviewsShown.reduce((a, r) => a + (r.rating || 0), 0) / reviewsShown.length).toFixed(1)}</span>
                    <div><Stars value={reviewsShown.reduce((a, r) => a + (r.rating || 0), 0) / reviewsShown.length} size={18} /><p className="text-[13px] text-gray-500 mt-1">{reviewsShown.length} review{reviewsShown.length === 1 ? "" : "s"}</p></div>
                  </div>
                  {reviewsShown.map((r) => (
                    <div key={r.id} className="py-4 border-b border-[var(--glass-line)] last:border-b-0">
                      <div className="flex items-center gap-3">
                        <Avatar url={r.profiles?.avatar_url} name={r.profiles?.username} size={36} />
                        <div className="min-w-0 flex-1"><p className="font-bold text-[14px] truncate">{r.profiles?.display_name || r.profiles?.username || "Customer"}</p><div className="flex items-center gap-2"><Stars value={r.rating || 0} size={13} /><span className="text-[12px] text-gray-500">{new Date(r.created_at).toLocaleDateString()}</span></div></div>
                      </div>
                      {r.title && <p className="mt-2 font-bold text-[15px]">{r.title}</p>}
                      {r.body && <p className="mt-1 text-[14.5px] leading-snug whitespace-pre-wrap break-words">{r.body}</p>}
                      {Array.isArray(r.media_urls) && r.media_urls.length > 0 && (
                        <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">{r.media_urls.map((u: string, i: number) => (
                          <button key={u} type="button" onClick={() => setReviewViewer({ items: r.media_urls.map((x: string) => ({ url: x, kind: isVideoUrl(x) ? "video" : "image" } as Attachment)), start: i })} aria-label="Open photo" className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-black/10 active:opacity-80">
                            {isVideoUrl(u) ? <><video src={`${u}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /><span className="absolute inset-0 flex items-center justify-center"><span className="w-7 h-7 rounded-full bg-black/55 flex items-center justify-center"><svg className="w-3.5 h-3.5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span></span></> : <img src={u} alt="" className="w-full h-full object-cover" />}
                          </button>
                        ))}</div>
                      )}
                      {r.product_id && productById[r.product_id] && (
                        <Link href={`/product/${r.product_id}`} className="mt-2 flex items-center gap-2.5 rounded-xl bg-black/[0.04] dark:bg-[#0A084B] p-2">
                          <span className="w-10 h-10 rounded-lg overflow-hidden bg-black/10 shrink-0">{productById[r.product_id].image_urls?.[0] && <img src={productById[r.product_id].image_urls[0]} alt="" className="w-full h-full object-cover" />}</span>
                          <span className="text-[13px] font-semibold truncate">{productById[r.product_id].title}</span>
                        </Link>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </main>
      <StoreSearch open={searchOpen} onClose={() => setSearchOpen(false)} storeName={store.name} query={query} setQuery={setQuery} products={products} cats={cats} onCategory={pickCategory} onSubmit={submitSearch} />
      {reviewViewer && <MediaViewer simple items={reviewViewer.items} start={reviewViewer.start} onClose={() => setReviewViewer(null)} />}
      {menu && (
        <AnchoredMenu
          onClose={() => setMenu(false)}
          actions={[
            { label: "Share store", icon: "M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z", onClick: () => setTimeout(() => setSharing(true), 0) },
            { label: "Copy store link", icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1", onClick: async () => {
              try { await navigator.clipboard.writeText(`${window.location.origin}/store/${store.handle}`); setNote("Store link copied."); } catch { setNote("Could not copy the link."); }
              setTimeout(() => setNote(""), 2500);
            } },
            ...(isOwner ? [{ label: "Store settings", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z", onClick: () => router.push("/store/settings") }] : []),
          ]}
        />
      )}
      {note && <div role="status" className="fixed z-[310] left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 toast-pill text-[var(--app-text)] px-5 min-h-[44px] rounded-full flex items-center text-[13.5px] font-semibold anim-pop">{note}</div>}
      {sharing && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

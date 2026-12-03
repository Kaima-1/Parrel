"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { StorePageSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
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
import { formatPrice, productImages } from "@/lib/format";

type Sort = "recommended" | "newest" | "price_asc" | "price_desc";
type Tab = "home" | "items" | "deals" | "reviews";
const onSale = (p: any) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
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
  const [meId, setMeId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  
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
        if (user && user.id !== storeData.owner_id) getFollowingIds(supabase, user.id).then((ids) => setIsFollowing(ids.includes(storeData.owner_id))).catch(() => {});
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

  if (loading) return <LoadingGate><StorePageSkeleton /></LoadingGate>;
  if (!store) return <div className="p-8 text-center text-gray-500 min-h-screen bg-[var(--app-bg)]">Store not found.</div>;

  const verified = store.verification_status === "approved";
  const pill = "h-10 px-5 rounded-full text-[14px] font-bold flex items-center justify-center press";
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
  const deals = products.filter(onSale);
  const dealsVisible = deals.filter((p) => !query.trim() || p.title?.toLowerCase().includes(query.trim().toLowerCase()));
  const alsoLike = [...products].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || +new Date(b.created_at || 0) - +new Date(a.created_at || 0));
  const promoOn = !!store.promo_enabled && !!(store.promo_title || store.promo_text || store.promo_image_url);
  const goItems = (key = "") => { setCat(key); setTab("items"); haptics.select(); window.scrollTo({ top: 0 }); };
  const rail = (list: any[]) => (
    <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 snap-x">
      {list.map((p) => <div key={p.id} className="shrink-0 w-[44%] md:w-[200px] snap-start"><ProductCard product={p} showStore={false} /></div>)}
    </div>
  );
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        {/* Top bar: back, search, share and manage. It sits above the banner and scrolls away with it. */}
        <div className="max-w-5xl mx-auto px-3 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+8px)] md:pt-4 pb-2 flex items-center gap-2">
          <button onClick={() => router.back()} aria-label="Back" className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-black/[0.06] dark:bg-[#0A084B] shrink-0 press">
            <svg className="w-[22px] h-[22px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div className="relative flex-1 min-w-0">
            <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); if (tab !== "items" && tab !== "deals") setTab("items"); }} placeholder={`Search in ${store.name}`} className="w-full bg-black/[0.06] dark:bg-[#0A084B] rounded-full pl-5 pr-11 h-10 text-[15px] border border-transparent" />
            <svg aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
          </div>
          <button onClick={() => setSharing(true)} aria-label="Share store" className="w-10 h-10 rounded-full bg-black/[0.06] dark:bg-[#0A084B] flex items-center justify-center press shrink-0">
            <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13" /></svg>
          </button>
          {isOwner && <Link href="/dashboard" className="h-10 px-4 rounded-full bg-[var(--accent)] text-white text-[14px] font-bold flex items-center press shrink-0">Manage</Link>}
        </div>

        {/* Banner, picture and bio laid out like a profile, with one Follow button for visitors */}
        <div className="relative h-36 md:h-56 w-full overflow-hidden bg-[#5a001e] dark:bg-gradient-to-br dark:from-[#5a001e] dark:to-[#0A084B]">
          {store.banner_url && <img src={store.banner_url} alt="" className="w-full h-full object-cover" />}
        </div>
        <div className="max-w-4xl mx-auto px-4 md:px-8">
          <div className="relative -mt-14 md:-mt-16 mb-3">
            <div className="w-[104px] h-[104px] md:w-28 md:h-28 rounded-full border-4 border-[var(--app-bg)] bg-white dark:bg-[#0A084B] shadow-lg overflow-hidden flex items-center justify-center text-4xl font-black text-[var(--accent)]">
              {store.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store.name?.charAt(0)?.toUpperCase() || "S"}
            </div>
          </div>
          <h1 className="text-2xl font-bold break-words flex items-center gap-1.5 leading-tight">{store.name}{verified && <span title="Verified store" aria-label="Verified store" className="inline-flex w-5 h-5 rounded-full bg-sky-500 text-white items-center justify-center shrink-0"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></span>}</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-3">@{store.handle}</p>
          {store.description && <p className="text-[15px] leading-snug text-[var(--app-text)] max-w-lg whitespace-pre-wrap break-words">{store.description}</p>}
          {!isOwner && (
            <button onClick={toggleFollow} disabled={followBusy} className={`mt-4 px-8 h-10 text-sm font-semibold rounded-xl transition-colors press ${isFollowing ? "bg-gray-100 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800" : "bg-blue-600 text-white hover:bg-blue-700"}`}>
              {isFollowing ? "Following" : "Follow"}
            </button>
          )}
          {store.vacation_mode && <p className="mt-3 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-4 py-3">This store is on a break. You can browse, but orders are paused.</p>}
          {store.announcement && <p className="mt-3 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] dark:text-pink-200 text-sm px-4 py-3 whitespace-pre-wrap break-words">{store.announcement}</p>}
        </div>

        {/* Tabs stay glued to the top while the page scrolls */}
        <div className="sticky top-0 z-40 glass-bar pt-[env(safe-area-inset-top,0px)] mt-3">
          <div className="max-w-5xl mx-auto px-3 md:px-8">
            <div className="flex">
              {([["home", "Home"], ["items", "Items"], ["deals", "Deals"], ["reviews", "Reviews"]] as [Tab, string][]).map(([t, label]) => (
                <button key={t} onClick={() => { haptics.select(); setTab(t); }} className={`flex-1 md:flex-none md:px-8 h-11 text-[15px] font-bold relative ${tab === t ? "text-[var(--app-text)]" : "text-gray-400"}`}>
                  {label}{tab === t && <span className="absolute bottom-0 inset-x-8 h-[3px] rounded-full bg-[var(--accent)]" />}
                </button>
              ))}
            </div>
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

        <div className="max-w-5xl mx-auto px-4 md:px-8">

          {tab === "home" && (
            <div className="pt-4 space-y-6">
              {products.length === 0 && <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 p-10 text-center rounded-3xl"><p className="text-gray-500">This store hasn&apos;t added any products yet.</p></div>}
              {deals.length > 0 && (
                <section>
                  <div className="flex items-center justify-between mb-2.5"><h2 className="flex items-center gap-1.5 text-[17px] font-black"><span className="text-[var(--accent)]">⚡</span> Deals</h2><button onClick={() => { haptics.select(); setTab("deals"); window.scrollTo({ top: 0 }); }} className="text-[13px] font-bold text-[var(--accent)] press">See all</button></div>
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
              {promoOn && (
                <section className="relative overflow-hidden rounded-3xl min-h-[132px] md:min-h-[170px] text-white bg-gradient-to-br from-[#5a001e] to-[#0A084B]">
                  {store.promo_image_url && <img src={store.promo_image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                  <div className="relative h-full min-h-[132px] md:min-h-[170px] p-5 md:p-8 flex flex-col justify-center items-start gap-1.5 bg-gradient-to-r from-black/65 via-black/30 to-transparent">
                    {store.promo_title && <h2 className="text-[22px] md:text-3xl font-black leading-tight break-words max-w-[85%]">{store.promo_title}</h2>}
                    {store.promo_text && <p className="text-[14px] md:text-base opacity-90 break-words max-w-[85%]">{store.promo_text}</p>}
                    {store.promo_button && <button onClick={() => { haptics.select(); setTab(store.promo_target === "deals" ? "deals" : "items"); window.scrollTo({ top: 0 }); }} className="mt-2 h-10 px-5 rounded-full bg-white text-black text-[14px] font-bold press">{store.promo_button}</button>}
                  </div>
                </section>
              )}
              {newest.length > 0 && <section><div className="flex items-center justify-between mb-2.5"><h2 className="font-extrabold text-[17px]">New arrivals</h2><button onClick={() => goItems()} className="text-[13px] font-bold text-[var(--accent)]">See all</button></div>{rail(newest)}</section>}
              {alsoLike.length > 0 && (
                <section>
                  <h2 className="font-extrabold text-[17px] mb-2.5">You may also like</h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 auto-rows-fr">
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
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 auto-rows-fr">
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
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 auto-rows-fr">
                  {visible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
                </div>
              )}
            </div>
          )}

          {tab === "reviews" && (
            <div className="pt-4 pb-6 max-w-2xl">
              {reviews === null ? (
                <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="space-y-2"><div className="flex items-center gap-3"><div className="skeleton w-10 h-10 rounded-full" /><div className="skeleton h-4 w-32" /></div><div className="skeleton h-3.5 w-[85%]" /><div className="skeleton h-3.5 w-[60%]" /></div>)}</div>
              ) : reviews.length === 0 ? (
                <p className="text-center text-gray-500 py-12">No reviews yet.</p>
              ) : (
                <>
                  <div className="flex items-center gap-4 pb-4 mb-2 border-b border-[var(--glass-line)]">
                    <span className="text-[40px] font-black leading-none">{(reviews.reduce((a, r) => a + (r.rating || 0), 0) / reviews.length).toFixed(1)}</span>
                    <div><Stars value={reviews.reduce((a, r) => a + (r.rating || 0), 0) / reviews.length} size={18} /><p className="text-[13px] text-gray-500 mt-1">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p></div>
                  </div>
                  {reviews.map((r) => (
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
      {reviewViewer && <MediaViewer simple items={reviewViewer.items} start={reviewViewer.start} onClose={() => setReviewViewer(null)} />}
      {sharing && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

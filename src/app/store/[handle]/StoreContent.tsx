"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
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

type Sort = "recommended" | "newest" | "price_asc" | "price_desc";
type Tab = "home" | "items" | "about";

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
  const [sharing, setSharing] = useState(false);
  const [cat, setCat] = useState("");
  const [tab, setTab] = useState<Tab>("home");
  
  useEffect(() => {
    if (!handle) return;
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      const { data: storeData } = await supabase.from("stores").select("*").eq("handle", handle).maybeSingle();
      if (storeData) {
        setStore(storeData);
        setIsOwner(!!user && user.id === storeData.owner_id);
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

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;
  if (!store) return <div className="p-8 text-center text-gray-500 min-h-screen bg-[var(--app-bg)]">Store not found.</div>;

  const verified = store.verification_status === "approved";
  const pill = "h-10 px-5 rounded-full text-[14px] font-bold flex items-center justify-center press";
  const featured = products.filter((p) => p.featured);
  const newest = [...products].sort((a, b) => +new Date(b.created_at || 0) - +new Date(a.created_at || 0)).slice(0, 8);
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
        {/* One glued block: back, search, actions, then the tabs and item filters. Nothing to line up, so no gap can open. */}
        <div className="sticky top-0 z-40 glass-bar pt-[env(safe-area-inset-top,0px)]">
          <div className="max-w-5xl mx-auto px-3 md:px-8 flex items-center gap-2 h-14">
            <button onClick={() => router.back()} aria-label="Back" className="md:hidden w-10 h-10 -ml-1 rounded-full flex items-center justify-center active:opacity-50 shrink-0"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
            <div className="relative flex-1 min-w-0">
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); if (tab !== "items") setTab("items"); }} placeholder={`Search in ${store.name}`} className="w-full bg-black/[0.06] dark:bg-[#0A084B] rounded-full pl-5 pr-11 h-10 text-[15px]" />
              <svg aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
            </div>
            <button onClick={() => setSharing(true)} aria-label="Share store" className="w-10 h-10 rounded-full bg-black/[0.06] dark:bg-[#0A084B] flex items-center justify-center press shrink-0">
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13" /></svg>
            </button>
            {isOwner ? (
              <Link href="/dashboard" className="h-10 px-4 rounded-full bg-[var(--accent)] text-white text-[14px] font-bold flex items-center press shrink-0">Manage</Link>
            ) : (
              <button onClick={() => router.push(`/chat?sellerId=${store.owner_id}`)} className="h-10 px-4 rounded-full bg-[var(--accent)] text-white text-[14px] font-bold press shrink-0">Message</button>
            )}
          </div>
          <div className="max-w-5xl mx-auto px-3 md:px-8">
            <div className="flex">
              {([["home", "Home"], ["items", `Items${products.length ? ` ${products.length}` : ""}`], ["about", "About"]] as [Tab, string][]).map(([t, label]) => (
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
                {cats.length > 1 && (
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

        {/* Identity: banner, logo, name, quick facts. It scrolls away under the glued block. */}
        {tab !== "items" && (
          <>
            <div className="relative h-32 md:h-52 w-full overflow-hidden" style={{ background: "linear-gradient(135deg, #5a001e, #0A084B)" }}>
              {store.banner_url && <img src={store.banner_url} alt="" className="w-full h-full object-cover" />}
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--app-bg)] to-transparent" />
            </div>
            <div className="max-w-5xl mx-auto px-4 md:px-8">
              <div className="relative z-10 -mt-12 flex items-end gap-3">
                <div className="w-[76px] h-[76px] md:w-24 md:h-24 rounded-full border-4 border-[var(--app-bg)] bg-white dark:bg-[#0A084B] shadow-lg overflow-hidden flex items-center justify-center text-3xl font-black text-[var(--accent)] shrink-0">
                  {store.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store.name?.charAt(0)?.toUpperCase() || "S"}
                </div>
                <div className="min-w-0 flex-1 pb-1.5">
                  <h1 className="text-[20px] md:text-2xl font-black break-words flex items-center gap-1.5 leading-tight">{store.name}{verified && <span title="Verified store" aria-label="Verified store" className="inline-flex w-[18px] h-[18px] rounded-full bg-sky-500 text-white items-center justify-center shrink-0"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.5} d="M5 13l4 4L19 7" /></svg></span>}</h1>
                  <p className="text-gray-500 dark:text-gray-400 text-[13px] font-medium">@{store.handle}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[12.5px] font-semibold">
                <span className="h-8 px-3 rounded-full bg-black/[0.05] dark:bg-[#0A084B] flex items-center gap-1"><b>{products.length}</b> product{products.length === 1 ? "" : "s"}</span>
                {cats.length > 0 && <span className="h-8 px-3 rounded-full bg-black/[0.05] dark:bg-[#0A084B] flex items-center gap-1"><b>{cats.length}</b> categor{cats.length === 1 ? "y" : "ies"}</span>}
                {store.created_at && <span className="h-8 px-3 rounded-full bg-black/[0.05] dark:bg-[#0A084B] flex items-center text-gray-500">Open since {new Date(store.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>}
              </div>
              {store.vacation_mode && <p className="mt-3 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-4 py-3">This store is on a break. You can browse, but orders are paused.</p>}
              {store.announcement && <p className="mt-3 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] dark:text-pink-200 text-sm px-4 py-3 whitespace-pre-wrap break-words">{store.announcement}</p>}
            </div>
          </>
        )}
        <div className="max-w-5xl mx-auto px-4 md:px-8">

          {tab === "home" && (
            <div className="pt-4 space-y-6">
              {products.length === 0 && <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 p-10 text-center rounded-3xl"><p className="text-gray-500">This store hasn&apos;t added any products yet.</p></div>}
              {featured.length > 0 && <section><h2 className="font-extrabold text-[17px] mb-2.5">Featured</h2>{rail(featured)}</section>}
              {newest.length > 0 && <section><div className="flex items-center justify-between mb-2.5"><h2 className="font-extrabold text-[17px]">New arrivals</h2><button onClick={() => goItems()} className="text-[13px] font-bold text-[var(--accent)]">See all</button></div>{rail(newest)}</section>}
              {cats.length > 0 && (
                <section>
                  <h2 className="font-extrabold text-[17px] mb-2.5">Shop by category</h2>
                  <div className="flex flex-wrap gap-2">{cats.map((c) => <button key={c.key} onClick={() => goItems(c.key)} className="h-10 px-5 rounded-full bg-black/[0.05] dark:bg-[#0A084B] text-[14px] font-semibold press">{c.short || c.label}</button>)}</div>
                </section>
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

          {tab === "about" && (
            <div className="pt-4 space-y-3 max-w-2xl">
              <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 rounded-3xl p-5">
                <h2 className="font-bold mb-1.5">About {store.name}</h2>
                <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap break-words">{store.description || "This store has not added a description yet."}</p>
              </div>
              <div className="bg-black/[0.03] dark:bg-[#0A084B]/60 rounded-3xl overflow-hidden">
                <Link href="/refund-policy" className="flex items-center justify-between px-5 py-3.5 text-sm font-semibold">Refund policy<span className="text-gray-400">›</span></Link>
                <Link href="/seller-policy" className="flex items-center justify-between px-5 py-3.5 text-sm font-semibold">Seller policy<span className="text-gray-400">›</span></Link>
              </div>
            </div>
          )}
        </div>
      </main>
      {sharing && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

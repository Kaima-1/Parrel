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

type Sort = "newest" | "price_asc" | "price_desc";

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
  const [sort, setSort] = useState<Sort>("newest");
  const [sharing, setSharing] = useState(false);
  const [cat, setCat] = useState("");
  const [tab, setTab] = useState<"products" | "about">("products");
  const [more, setMore] = useState(false);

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
    if (sort === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    return [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  }, [products, query, sort, cat]);
  const cats = useMemo(() => CATEGORIES.filter((c) => products.some((p) => p.category === c.key)), [products]);

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;
  if (!store) return <div className="p-8 text-center text-gray-500 min-h-screen bg-gray-50 dark:bg-black">Store not found.</div>;

  const verified = store.verification_status === "approved";
  const pill = "h-10 px-5 rounded-full text-[14px] font-bold flex items-center justify-center press";
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        {/* Banner and logo */}
        <div className="relative h-36 md:h-60 w-full overflow-hidden" style={{ background: "linear-gradient(135deg, #5a001e, #2a0010)" }}>
          {store.banner_url && <img src={store.banner_url} alt="" className="w-full h-full object-cover" />}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent" />
        </div>

        <div className="max-w-5xl mx-auto px-4 md:px-8">
          <div className="-mt-12 md:-mt-14 flex items-end justify-between gap-3">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-[28px] border-4 border-gray-50 dark:border-black bg-white dark:bg-[#0B0B33] shadow-lg overflow-hidden flex items-center justify-center text-4xl font-black text-[var(--accent)] shrink-0">
              {store.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store.name?.charAt(0)?.toUpperCase() || "S"}
            </div>
            <div className="flex gap-2 pb-1">
              {isOwner ? (
                <>
                  <Link href="/dashboard/settings" className={`${pill} border border-gray-300 dark:border-gray-700`}>Edit</Link>
                  <Link href="/dashboard" className={`${pill} bg-[var(--accent)] text-white`}>Manage</Link>
                </>
              ) : (
                <button onClick={() => router.push(`/chat?sellerId=${store.owner_id}`)} className={`${pill} bg-[var(--accent)] text-white`}>Message</button>
              )}
              <button onClick={() => setSharing(true)} aria-label="Share store" className="w-10 h-10 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center press">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
              </button>
            </div>
          </div>

          <div className="mt-3">
            <h1 className="text-[22px] md:text-3xl font-black break-words flex items-center gap-2 leading-tight">{store.name}{verified && <span title="Verified store" aria-label="Verified store" className="inline-flex w-5 h-5 rounded-full bg-sky-500 text-white items-center justify-center shrink-0"><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.5} d="M5 13l4 4L19 7" /></svg></span>}</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">@{store.handle}</p>
            {store.description && (
              <div className="mt-2 max-w-2xl">
                <p className={`text-[14px] leading-relaxed text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words ${more ? "" : "line-clamp-2"}`}>{store.description}</p>
                {store.description.length > 110 && <button onClick={() => setMore((v) => !v)} className="text-[13px] font-bold text-gray-500 mt-0.5">{more ? "Less" : "More"}</button>}
              </div>
            )}
            <div className="mt-3 flex gap-6 text-sm">
              <span><b className="text-base">{products.length}</b> <span className="text-gray-500">product{products.length === 1 ? "" : "s"}</span></span>
              {cats.length > 0 && <span><b className="text-base">{cats.length}</b> <span className="text-gray-500">categor{cats.length === 1 ? "y" : "ies"}</span></span>}
            </div>
          </div>

          {store.vacation_mode && <p className="mt-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-4 py-3">This store is on a break. You can browse, but orders are paused.</p>}
          {store.announcement && <p className="mt-3 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] dark:text-pink-200 text-sm px-4 py-3 whitespace-pre-wrap break-words">{store.announcement}</p>}

          {/* Tabs */}
          <div className="mt-5 sticky top-[var(--topbar-h,0px)] z-20 -mx-4 px-4 md:mx-0 md:px-0 bg-gray-50/95 dark:bg-black/95 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 flex">
            {(["products", "about"] as const).map((t) => (
              <button key={t} onClick={() => { haptics.select(); setTab(t); }} className={`flex-1 md:flex-none md:px-8 h-11 text-[15px] font-bold capitalize relative ${tab === t ? "text-gray-900 dark:text-white" : "text-gray-400"}`}>
                {t}{tab === t && <span className="absolute bottom-0 inset-x-6 h-[3px] rounded-full bg-[var(--accent)]" />}
              </button>
            ))}
          </div>

          {tab === "products" ? (
            <div className="pt-4">
              <div className="flex gap-2 mb-3">
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${store.name}`} className="flex-1 min-w-0 bg-white dark:bg-[#0B0B33] border border-gray-200 dark:border-gray-800 rounded-full px-5 h-11 text-[16px] outline-none" />
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="bg-white dark:bg-[#0B0B33] border border-gray-200 dark:border-gray-800 rounded-full px-3 h-11 text-sm font-semibold outline-none">
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                </select>
              </div>
              {cats.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 mb-4">
                  {[{ key: "", label: "All" }, ...cats.map((c) => ({ key: c.key, label: c.short || c.label }))].map((c) => (
                    <button key={c.key} onClick={() => setCat(c.key)} className={`h-9 px-4 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 ${cat === c.key ? "bg-[var(--accent)] text-white" : "bg-white dark:bg-[#0B0B33] border border-gray-200 dark:border-gray-800"}`}>{c.label}</button>
                  ))}
                </div>
              )}
              {visible.length === 0 ? (
                <div className="bg-white dark:bg-[#0B0B33] p-10 text-center rounded-3xl border border-gray-200 dark:border-gray-800">
                  <p className="text-gray-500">{products.length === 0 ? "This store hasn't added any products yet." : "No products match your search."}</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 auto-rows-fr">
                  {visible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
                </div>
              )}
            </div>
          ) : (
            <div className="pt-4 space-y-3 max-w-2xl">
              <div className="bg-white dark:bg-[#0B0B33] rounded-3xl border border-gray-200 dark:border-gray-800 p-5">
                <h2 className="font-bold mb-1.5">About {store.name}</h2>
                <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap break-words">{store.description || "This store has not added a description yet."}</p>
              </div>
              <div className="bg-white dark:bg-[#0B0B33] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <Link href="/refund-policy" className="flex items-center justify-between px-5 h-13 py-3.5 text-sm font-semibold border-b border-gray-100 dark:border-gray-800">Refund policy<span className="text-gray-400">›</span></Link>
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

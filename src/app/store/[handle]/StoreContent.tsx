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

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="h-40 md:h-64 w-full bg-gradient-to-r from-gray-800 to-gray-900 dark:from-gray-900 dark:to-black overflow-hidden">
          {store.banner_url && <img src={store.banner_url} alt="" className="w-full h-full object-cover" />}
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-8">
          <div className="relative -mt-12 md:-mt-16 mb-5 flex flex-col md:flex-row md:items-end gap-4 md:gap-6">
            <div className="w-24 h-24 md:w-36 md:h-36 rounded-3xl border-4 border-gray-50 dark:border-black bg-white dark:bg-[#16181C] shadow-md flex items-center justify-center text-4xl font-bold text-gray-300 dark:text-gray-600 overflow-hidden shrink-0">
              {store.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store.name?.charAt(0) || "S"}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <h1 className="text-2xl md:text-3xl font-black break-words flex items-center gap-2">{store.name}{store.verification_status === "approved" && <span title="Verified store" aria-label="Verified store" className="inline-flex w-6 h-6 rounded-full bg-blue-500 text-white items-center justify-center text-xs shrink-0">✓</span>}</h1>
              <p className="text-gray-500 dark:text-gray-400 font-medium">@{store.handle} · {products.length} product{products.length === 1 ? "" : "s"}</p>
            </div>
            <div className="flex gap-2 pb-1">
              {isOwner ? (
                <>
                  <Link href="/dashboard/settings" className="flex-1 md:flex-none h-11 px-5 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#16181C] font-semibold text-sm flex items-center justify-center">Customize</Link>
                  <Link href="/dashboard" className="flex-1 md:flex-none h-11 px-5 rounded-full bg-blue-600 text-white font-semibold text-sm flex items-center justify-center active:bg-blue-700">Manage store</Link>
                </>
              ) : (
                <button onClick={() => router.push(`/chat?sellerId=${store.owner_id}`)} className="flex-1 md:flex-none h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold text-sm active:opacity-80">Message</button>
              )}
              <button onClick={() => setSharing(true)} aria-label="Share store" className="w-11 h-11 shrink-0 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#16181C] flex items-center justify-center active:bg-gray-100 dark:active:bg-gray-800">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
              </button>
            </div>
          </div>

          {store.vacation_mode && <p className="mb-4 rounded-3xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-sm px-5 py-3.5">This store is on a break. You can browse, but orders are paused.</p>}
          {store.announcement && <p className="mb-4 rounded-3xl bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 text-sm px-5 py-3.5 whitespace-pre-wrap break-words">{store.announcement}</p>}

          {store.description && <div className="bg-white dark:bg-[#16181C] p-5 rounded-3xl border border-gray-200 dark:border-gray-800 mb-5"><p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed whitespace-pre-wrap break-words">{store.description}</p></div>}

          <div className="flex gap-2 mb-3">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${store.name}`} className="flex-1 min-w-0 bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-full px-5 h-12 text-[16px] outline-none focus:ring-2 focus:ring-blue-500" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-full px-4 h-12 text-sm font-semibold outline-none max-w-[42%] sm:w-48">
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
          {cats.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 mb-5">
              {[{ key: "", label: "All" }, ...cats.map((c) => ({ key: c.key, label: c.short || c.label }))].map((c) => (
                <button key={c.key} onClick={() => setCat(c.key)} className={`h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 ${cat === c.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800"}`}>{c.label}</button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <div className="bg-white dark:bg-[#16181C] p-12 text-center rounded-3xl border border-gray-200 dark:border-gray-800">
              <p className="text-gray-500">{products.length === 0 ? "This store hasn't added any products yet." : "No products match your search."}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5 auto-rows-fr">
              {visible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
            </div>
          )}
        </div>
      </main>
      {sharing && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

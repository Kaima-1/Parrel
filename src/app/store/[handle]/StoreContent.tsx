"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ShareModal from "@/components/ui/ShareModal";
import ProductCard from "@/features/shop/ProductCard";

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

  useEffect(() => {
    if (!handle) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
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
    const list = products.filter((p) => !q || p.title?.toLowerCase().includes(q));
    if (sort === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, query, sort]);

  if (loading) return <div className="p-8 text-center text-gray-500 min-h-screen bg-gray-50 dark:bg-black">Loading store...</div>;
  if (!store) return <div className="p-8 text-center text-gray-500 min-h-screen bg-gray-50 dark:bg-black">Store not found.</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="h-40 md:h-64 w-full bg-gradient-to-r from-gray-800 to-gray-900 dark:from-gray-900 dark:to-black overflow-hidden">
          {store.banner_url && <img src={store.banner_url} alt="" className="w-full h-full object-cover" />}
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-8">
          <div className="relative -mt-12 md:-mt-16 mb-6 flex flex-col md:flex-row md:items-end gap-4 md:gap-6">
            <div className="w-24 h-24 md:w-36 md:h-36 rounded-2xl border-4 border-gray-50 dark:border-black bg-white dark:bg-[#16181C] shadow-md flex items-center justify-center text-4xl font-bold text-gray-300 dark:text-gray-600 overflow-hidden shrink-0">
              {store.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store.name?.charAt(0) || "S"}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <h1 className="text-2xl md:text-3xl font-black break-words">{store.name}</h1>
              <p className="text-gray-500 dark:text-gray-400 font-medium">@{store.handle}</p>
            </div>
            <div className="flex gap-2 pb-1">
              {isOwner ? (
                <>
                  <Link href="/dashboard/settings" className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#16181C] font-semibold text-sm hover:bg-gray-100 dark:hover:bg-gray-800">Customize</Link>
                  <Link href="/dashboard" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700">Manage store</Link>
                </>
              ) : (
                <button onClick={() => router.push(`/chat?sellerId=${store.owner_id}`)} className="px-5 py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black font-semibold text-sm hover:opacity-85">Message</button>
              )}
              <button onClick={() => setSharing(true)} aria-label="Share store" className="w-11 h-11 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#16181C] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#16181C] p-5 rounded-2xl border border-gray-200 dark:border-gray-800 mb-6 flex flex-col md:flex-row justify-between md:items-center gap-4">
            <p className="text-gray-700 dark:text-gray-300 max-w-2xl text-sm leading-relaxed whitespace-pre-wrap break-words">{store.description || "No description provided."}</p>
            <div className="text-center shrink-0">
              <p className="font-bold text-lg">{products.length}</p>
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Products</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${store.name}`} className="flex-1 bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm outline-none sm:w-48">
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>

          {visible.length === 0 ? (
            <div className="bg-white dark:bg-[#16181C] p-12 text-center rounded-2xl border border-gray-200 dark:border-gray-800">
              <p className="text-gray-500">{products.length === 0 ? "This store hasn't added any products yet." : "No products match your search."}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
              {visible.map((p) => <ProductCard key={p.id} product={p} showStore={false} />)}
            </div>
          )}
        </div>
      </main>
      {sharing && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

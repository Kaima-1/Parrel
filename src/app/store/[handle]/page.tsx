"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";

export default function StorePage() {
  const params = useParams();
  const handle = params.handle as string;
  const [store, setStore] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const fetchStoreData = async () => {
      const { data: storeData } = await supabase.from("stores").select("*").eq("handle", handle).single();
      if (storeData) {
        setStore(storeData);
        const { data: productData } = await supabase.from("products").select("*").eq("store_id", storeData.id).eq("published", true);
        if (productData) setProducts(productData);
      }
      setLoading(false);
    };
    if (handle) fetchStoreData();
  }, [handle, supabase]);

  if (!mounted || loading) return <div className="p-8 text-center text-gray-500">Loading store...</div>;
  if (!store) return <div className="p-8 text-center text-gray-500">Store not found.</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="h-48 md:h-72 w-full bg-gradient-to-r from-gray-800 to-gray-900 dark:from-gray-900 dark:to-black transition-colors"></div>
        <div className="max-w-5xl mx-auto px-4 md:px-8">
          <div className="relative -mt-16 md:-mt-24 mb-6 flex flex-col md:flex-row md:items-end gap-6">
            <div className="w-32 h-32 md:w-44 md:h-44 rounded-2xl border-4 border-gray-50 dark:border-black bg-white dark:bg-[#16181C] shadow-md flex items-center justify-center text-5xl font-bold text-gray-300 dark:text-gray-600 transition-colors">
               {store.name?.charAt(0) || "S"}
            </div>
            <div className="flex-1 pb-2">
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-3xl font-black">{store.name}</h1>
                <svg className="w-6 h-6 text-blue-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
              </div>
              <p className="text-gray-500 dark:text-gray-400 font-medium">@{store.handle}</p>
            </div>
            <div className="pb-2">
              <button className="bg-black dark:bg-white text-white dark:text-black px-8 py-3 rounded-full font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors w-full md:w-auto shadow-sm">
                Follow Store
              </button>
            </div>
          </div>
          <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-colors">
            <p className="text-gray-700 dark:text-gray-300 max-w-2xl text-sm leading-relaxed">{store.description || "No description provided."}</p>
            <div className="flex gap-6 shrink-0 text-center">
              <div>
                <p className="font-bold text-lg text-gray-900 dark:text-white">{products.length}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wider">Products</p>
              </div>
              <div>
                <p className="font-bold text-lg text-gray-900 dark:text-white">0</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wider">Reviews</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 border-b border-gray-200 dark:border-gray-800 mb-6 px-2 transition-colors">
            <button className="pb-3 border-b-2 border-black dark:border-white font-semibold text-sm">All Products</button>
            <button className="pb-3 text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white font-medium text-sm transition-colors">New Arrivals</button>
          </div>
          {products.length === 0 ? (
            <div className="bg-white dark:bg-[#16181C] p-12 text-center rounded-2xl border border-gray-100 dark:border-gray-800 transition-colors">
              <p className="text-gray-500 dark:text-gray-400">This store hasn't added any products yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {products.map((product) => (
                <Link href={`/product/${product.id}`} key={product.id} className="group flex flex-col bg-white dark:bg-[#16181C] rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden hover:shadow-md transition-all">
                  <div className="aspect-square bg-gray-100 dark:bg-gray-800 w-full relative overflow-hidden transition-colors">
                    <div className="absolute inset-0 flex items-center justify-center text-gray-300 dark:text-gray-600 group-hover:scale-105 transition-transform duration-300">
                       <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    </div>
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm md:text-base line-clamp-1">{product.title}</h3>
                    <p className="text-gray-900 dark:text-white font-bold mt-1">₦{(product.price / 100).toFixed(2)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
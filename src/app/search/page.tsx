"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";

export default function SearchPage() {
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const fetchExploreData = async () => {
      const { data: prodData } = await supabase.from("products").select("*").limit(12);
      if (prodData) setProducts(prodData);

      const { data: profData } = await supabase.from("profiles").select("*").limit(5);
      if (profData) setProfiles(profData);
      
      setLoading(false);
    };
    fetchExploreData();
  }, [supabase]);

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full pb-24 md:pb-8">
        
        {/* Search Bar */}
        <div className="relative mb-8">
          <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input 
            type="text" 
            placeholder="Search products, creators, or stores..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-2xl pl-12 pr-4 py-4 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm text-lg transition-colors placeholder-gray-400 dark:placeholder-gray-500"
          />
        </div>

        {/* Suggested Creators */}
        <div className="mb-10">
          <h2 className="text-lg font-bold mb-4">Suggested Creators</h2>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {profiles.map(profile => (
              <Link key={profile.id} href={`/user/${profile.username}`} className="flex flex-col items-center shrink-0 group">
                <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-yellow-400 to-purple-500 p-[2px] mb-2 group-hover:scale-105 transition-transform">
                  <div className="w-full h-full bg-white dark:bg-black rounded-full flex items-center justify-center font-bold text-xl uppercase border-2 border-white dark:border-black transition-colors">
                    {profile.username?.charAt(0) || "U"}
                  </div>
                </div>
                <span className="text-sm font-semibold">@{profile.username}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Explore Grid */}
        <div>
          <h2 className="text-lg font-bold mb-4">Explore Products</h2>
          {loading ? (
             <p className="text-gray-500">Loading explore feed...</p>
          ) : products.length === 0 ? (
            <div className="bg-white dark:bg-[#16181C] p-12 rounded-2xl text-center border border-gray-100 dark:border-gray-800 shadow-sm transition-colors">
              <p className="text-gray-500 mb-2">No products found on the platform yet.</p>
              <p className="text-sm text-gray-400">When sellers add products, they will appear here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {products.map(product => (
                <Link href={`/product/${product.id}`} key={product.id} className="group aspect-square bg-gray-200 dark:bg-gray-800 rounded-xl overflow-hidden relative transition-colors">
                  <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm font-medium p-4 text-center">
                    {product.title}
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
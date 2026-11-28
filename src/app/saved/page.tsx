"use client";
import { getAuthUser } from "@/lib/auth";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import { formatPrice, productImages } from "@/lib/format";

export default function SavedProducts() {
  const router = useRouter();
  const supabase = createClient();
  const [items, setItems] = useState<any[] | null>(null);
  const [me, setMe] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/saved");
    setMe(user.id);
    const { data: saves } = await supabase.from("product_saves").select("product_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
    const ids = (saves || []).map((s: any) => s.product_id);
    if (ids.length === 0) return setItems([]);
    const { data: products } = await supabase.from("products").select("id, title, price, image_urls, stock, published").in("id", ids);
    const byId = new Map((products || []).map((p: any) => [p.id, p]));
    setItems(ids.map((id: string) => byId.get(id)).filter(Boolean));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (id: string) => {
    setItems((cur) => (cur || []).filter((p) => p.id !== id));
    if (me) await supabase.from("product_saves").delete().eq("product_id", id).eq("user_id", me);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Saved products</h1>
        </div>
        <div className="max-w-3xl mx-auto p-4 mt-2">
          {items === null ? <p className="text-sm text-gray-500">Loading...</p> : items.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 p-8 text-center">
              <p className="font-bold">Nothing saved yet</p>
              <p className="text-sm text-gray-500 mt-1">Tap the heart on a product to keep it here. You get a notice if the price drops.</p>
              <Link href="/explore" className="inline-block mt-4 h-10 leading-10 px-5 rounded-full bg-[var(--accent)] text-white text-sm font-bold">Explore products</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {items.map((p) => (
                <div key={p.id} className="rounded-2xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 overflow-hidden">
                  <Link href={`/product/${p.id}`} className="block">
                    <div className="aspect-square bg-gray-100 dark:bg-gray-800"><ProductImage url={productImages(p)[0]} /></div>
                    <div className="p-3">
                      <p className="font-semibold text-sm line-clamp-2">{p.title}</p>
                      <p className="font-bold mt-1">{formatPrice(p.price)}</p>
                      {(!p.published || (p.stock ?? 0) <= 0) && <p className="text-xs text-red-500 font-semibold mt-0.5">{!p.published ? "Not available" : "Out of stock"}</p>}
                    </div>
                  </Link>
                  <button onClick={() => remove(p.id)} className="w-full h-10 border-t border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500">Remove</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

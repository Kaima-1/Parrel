"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ShareModal from "@/components/ui/ShareModal";
import { formatPrice, productImages } from "@/lib/format";

type Filter = "all" | "published" | "draft" | "low" | "out";
const LOW_STOCK = 5;

export default function DashboardProducts() {
  const router = useRouter();
  const supabase = createClient();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [sharing, setSharing] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");
    const { data } = await supabase.from("products").select("*, product_variants ( id, stock )").eq("store_id", store.id).order("created_at", { ascending: false });
    setProducts(data || []);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 2500);
    return () => clearTimeout(t);
  }, [message]);

  const totalStock = (p: any) => (p.product_variants?.length > 0 ? p.product_variants.reduce((n: number, v: any) => n + (v.stock || 0), 0) : p.stock || 0);

  const counts = useMemo(() => ({
    all: products.length,
    published: products.filter((p) => p.published).length,
    draft: products.filter((p) => !p.published).length,
    low: products.filter((p) => totalStock(p) > 0 && totalStock(p) <= LOW_STOCK).length,
    out: products.filter((p) => totalStock(p) <= 0).length,
  }), [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.title?.toLowerCase().includes(q) && !p.sku?.toLowerCase().includes(q)) return false;
      if (filter === "published") return p.published;
      if (filter === "draft") return !p.published;
      if (filter === "low") return totalStock(p) > 0 && totalStock(p) <= LOW_STOCK;
      if (filter === "out") return totalStock(p) <= 0;
      return true;
    });
  }, [products, search, filter]);

  const run = async (fn: () => PromiseLike<{ error: any }>, okMessage: string) => {
    const { error } = await fn();
    if (error) { console.error(error); setMessage("Something went wrong. Please try again."); return; }
    setMessage(okMessage);
    await load();
  };

  const togglePublish = (p: any) => run(() => supabase.from("products").update({ published: !p.published }).eq("id", p.id), p.published ? "Moved to drafts" : "Product published");
  const updateStock = (p: any, value: string) => {
    const n = parseInt(value);
    if (Number.isNaN(n) || n < 0 || n === p.stock) return;
    return run(() => supabase.from("products").update({ stock: n }).eq("id", p.id), "Stock updated");
  };
  const remove = (ids: string[]) => {
    if (!window.confirm(`Delete ${ids.length} product${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) return;
    setSelected([]);
    return run(() => supabase.from("products").delete().in("id", ids), "Deleted");
  };
  const bulkPublish = (published: boolean) => {
    const ids = selected;
    setSelected([]);
    return run(() => supabase.from("products").update({ published }).in("id", ids), published ? "Published" : "Moved to drafts");
  };
  const duplicate = async (p: any) => {
    const { id, created_at, updated_at, product_variants, ...rest } = p;
    await run(() => supabase.from("products").insert({ ...rest, title: `${p.title} (copy)`, published: false }), "Duplicated as a draft");
  };

  const allSelected = visible.length > 0 && visible.every((p) => selected.includes(p.id));
  const chips: { key: Filter; label: string }[] = [
    { key: "all", label: "All" }, { key: "published", label: "Published" }, { key: "draft", label: "Drafts" },
    { key: "low", label: "Low stock" }, { key: "out", label: "Out of stock" },
  ];

  if (loading) return <div className="p-8 text-center text-gray-500">Loading products...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-3">
        <div><h2 className="text-xl font-bold">Products</h2><p className="text-sm text-gray-500">Manage your catalog, stock and visibility.</p></div>
        <div className="flex gap-2">
          <Link href="/dashboard/import" className="flex-1 md:flex-none text-center bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800">Import</Link>
          <Link href="/dashboard/products/new" className="flex-1 md:flex-none text-center bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700">Add product</Link>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="bg-white dark:bg-[#16181C] p-10 md:p-16 rounded-2xl border border-gray-200 dark:border-gray-800 text-center">
          <h3 className="text-2xl font-black mb-2">Let's build your catalog</h3>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">Add your first product with photos, or import an existing catalog.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/dashboard/products/new" className="bg-black dark:bg-white text-white dark:text-black px-6 py-3 rounded-xl font-semibold">Add manually</Link>
            <Link href="/dashboard/import" className="border border-gray-200 dark:border-gray-800 px-6 py-3 rounded-xl font-semibold">Import catalog</Link>
          </div>
        </div>
      ) : (
        <>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU" className="w-full bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {chips.map((c) => (
              <button key={c.key} onClick={() => setFilter(c.key)} className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${filter === c.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800"}`}>
                {c.label} <span className="opacity-60">{counts[c.key]}</span>
              </button>
            ))}
          </div>

          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/40 rounded-xl px-4 py-2.5 anim-pop">
              <span className="text-sm font-semibold mr-auto">{selected.length} selected</span>
              <button onClick={() => bulkPublish(true)} className="text-sm font-semibold text-blue-700 dark:text-blue-300">Publish</button>
              <button onClick={() => bulkPublish(false)} className="text-sm font-semibold">Move to drafts</button>
              <button onClick={() => remove(selected)} className="text-sm font-semibold text-red-600">Delete</button>
              <button onClick={() => setSelected([])} className="text-sm text-gray-500">Clear</button>
            </div>
          )}

          <div className="bg-white dark:bg-[#16181C] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visible.map((p) => p.id))} aria-label="Select all" className="w-4 h-4" />
              <span>{visible.length} product{visible.length === 1 ? "" : "s"}</span>
            </div>
            {visible.length === 0 ? (
              <p className="p-12 text-center text-gray-500">No products match.</p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {visible.map((p) => {
                  const img = productImages(p)[0];
                  const stock = totalStock(p);
                  const hasVariants = p.product_variants?.length > 0;
                  return (
                    <div key={p.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <input type="checkbox" checked={selected.includes(p.id)} onChange={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} aria-label={`Select ${p.title}`} className="w-4 h-4 shrink-0" />
                        <div className="w-14 h-14 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-hidden shrink-0 flex items-center justify-center text-gray-400 text-xs">
                          {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : "No photo"}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/dashboard/products/${p.id}/edit`} className="font-bold truncate block">{p.title}</Link>
                          <p className="text-sm text-gray-500">{formatPrice(p.price)}{p.sku ? ` · ${p.sku}` : ""}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {hasVariants ? (
                          <span className="text-xs text-gray-500">{stock} in stock across {p.product_variants.length} variants</span>
                        ) : (
                          <label className="flex items-center gap-2 text-xs text-gray-500">Stock
                            <input type="number" min={0} defaultValue={p.stock} key={`${p.id}-${p.stock}`} onBlur={(e) => updateStock(p, e.target.value)} className={`w-16 bg-gray-50 dark:bg-black border rounded-lg px-2 py-1 text-sm text-center outline-none ${stock <= 0 ? "border-red-300 text-red-600" : stock <= LOW_STOCK ? "border-orange-300" : "border-gray-200 dark:border-gray-700"}`} />
                          </label>
                        )}
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${p.published ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"}`}>{p.published ? "Published" : "Draft"}</span>
                        <div className="flex gap-1.5 ml-auto md:ml-0">
                          <Link href={`/dashboard/products/${p.id}/edit`} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800">Edit</Link>
                          <button onClick={() => togglePublish(p)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800">{p.published ? "Unpublish" : "Publish"}</button>
                          {p.published && <button onClick={() => setSharing(p.id)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800">Share</button>}
                          <button onClick={() => duplicate(p)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 hidden sm:block">Duplicate</button>
                          <button onClick={() => remove([p.id])} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30">Delete</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {message && <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[120] text-sm font-semibold anim-pop">{message}</div>}
      {sharing && <ShareModal path={`/product/${sharing}`} title="Share product" onClose={() => setSharing(null)} />}
    </div>
  );
}

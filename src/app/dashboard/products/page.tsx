"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { DashboardPaneSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toCsv } from "@/lib/importRules";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ShareModal from "@/components/ui/ShareModal";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import { MENU_CARD } from "@/components/ui/menuStyles";
import PopRow from "@/components/ui/PopRow";
import { formatPrice, productImages } from "@/lib/format";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import CachedImage from "@/components/ui/CachedImage";

type Filter = "all" | "published" | "draft" | "low" | "out";
type Sort = "newest" | "oldest" | "price_high" | "price_low" | "stock_low" | "name";
type BulkUndo = { text: string; run: () => Promise<{ error?: { message?: string } | null }> } | null;
const DEFAULT_LOW = 5;

const pill = (on: boolean) => `h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${on ? "ui-btn" : "text-gray-700 dark:text-gray-300 ui-glass"}`;

export default function DashboardProducts() {
  const router = useRouter();
  const supabase = createClient();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [selected, setSelected] = useState<string[]>([]);
  const [sharing, setSharing] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [menuUp, setMenuUp] = useState(false);
  const [bulk, setBulk] = useState<null | "category" | "price" | "stock">(null);
  const [undo, setUndo] = useState<BulkUndo>(null);
  const [undoing, setUndoing] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");
    const { data } = await supabase.from("products").select("*, product_variants ( id, stock )").eq("store_id", store.id).order("created_at", { ascending: false });
    setProducts(data || []);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(""), 2500); return () => clearTimeout(t); }, [message]);
  useOutsideDismiss(!!menuFor, (t) => !!t.closest?.("[data-row-menu]"), () => setMenuFor(null));

  const totalStock = (p: any) => (p.product_variants?.length > 0 ? p.product_variants.reduce((n: number, v: any) => n + (v.stock || 0), 0) : p.stock || 0);
  const lowAt = (p: any) => p.low_stock_threshold ?? DEFAULT_LOW;
  const isLow = (p: any) => totalStock(p) > 0 && totalStock(p) <= lowAt(p);

  const counts = useMemo(() => ({
    all: products.length,
    published: products.filter((p) => p.published).length,
    draft: products.filter((p) => !p.published).length,
    low: products.filter(isLow).length,
    out: products.filter((p) => totalStock(p) <= 0).length,
  }), [products]);

  const stats = useMemo(() => ({
    units: products.reduce((n, p) => n + totalStock(p), 0),
    value: products.reduce((n, p) => n + totalStock(p) * (p.price || 0), 0),
  }), [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (q && !p.title?.toLowerCase().includes(q) && !p.sku?.toLowerCase().includes(q) && !p.brand?.toLowerCase().includes(q)) return false;
      if (cat && p.category !== cat) return false;
      if (filter === "published") return p.published;
      if (filter === "draft") return !p.published;
      if (filter === "low") return isLow(p);
      if (filter === "out") return totalStock(p) <= 0;
      return true;
    });
    const by: Record<Sort, (a: any, b: any) => number> = {
      newest: () => 0,
      oldest: (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      price_high: (a, b) => b.price - a.price,
      price_low: (a, b) => a.price - b.price,
      stock_low: (a, b) => totalStock(a) - totalStock(b),
      name: (a, b) => String(a.title).localeCompare(String(b.title)),
    };
    return [...list].sort(by[sort]);
  }, [products, search, filter, cat, sort]);

  const run = async (fn: () => PromiseLike<{ error: any }>, ok: string, nextUndo: BulkUndo = null) => {
    const { error } = await fn();
    if (error) { console.error(error); setUndo(null); setMessage(/column|category/.test(error.message || "") ? "Run the latest SQL (072) first." : "Something went wrong. Please try again."); return; }
    setMessage(ok);
    setUndo(nextUndo);
    await load();
  };

  const togglePublish = (p: any) => run(() => supabase.from("products").update({ published: !p.published }).eq("id", p.id), p.published ? "Moved to drafts" : "Product published");
  const updateStock = (p: any, value: string) => {
    const n = parseInt(value);
    if (Number.isNaN(n) || n < 0 || n === p.stock) return;
    return run(() => supabase.from("products").update({ stock: n }).eq("id", p.id), "Stock updated");
  };
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const undoLast = async () => {
    if (!undo || undoing) return;
    setUndoing(true);
    const { error } = await undo.run();
    setUndoing(false);
    if (error) { console.error(error); setMessage("Could not undo. Please try again."); return; }
    setUndo(null);
    setMessage("Undone");
    await load();
  };
  const remove = async (ids: string[]) => {
    const snap = products.filter((p) => ids.includes(p.id));
    const { data: variantRows, error: fetchErr } = await supabase.from("product_variants").select("*").in("product_id", ids);
    if (fetchErr) { console.error(fetchErr); setMessage("Something went wrong. Please try again."); return; }
    const productRows = snap.map((p) => { const row = { ...p }; delete row.product_variants; return row; });
    const variants = variantRows || [];
    setSelected((s) => s.filter((id) => !ids.includes(id)));
    return run(() => supabase.from("products").delete().in("id", ids), `Deleted ${ids.length} product${ids.length === 1 ? "" : "s"}`, {
      text: `${ids.length} product${ids.length === 1 ? "" : "s"} deleted`,
      run: async () => {
        const { error } = await supabase.from("products").insert(productRows);
        if (error) return { error };
        if (variants.length > 0) {
          const { error: variantErr } = await supabase.from("product_variants").insert(variants);
          if (variantErr) { await supabase.from("products").delete().in("id", ids); return { error: variantErr }; }
        }
        return { error: null };
      },
    });
  };
  const bulkPublish = (published: boolean) => {
    const ids = selected;
    const prev = products.filter((p) => ids.includes(p.id) && !!p.published !== published).map((p) => ({ id: p.id, published: !!p.published }));
    if (prev.length === 0) { setMessage(published ? "Already published" : "Already in drafts"); return Promise.resolve(); }
    return run(() => supabase.from("products").update({ published }).in("id", prev.map((p) => p.id)), published ? "Published" : "Moved to drafts", {
      text: published ? "Products published" : "Products moved to drafts",
      run: async () => {
        for (const p of prev) {
          const { error } = await supabase.from("products").update({ published: p.published }).eq("id", p.id);
          if (error) return { error };
        }
        return { error: null };
      },
    });
  };
  const bulkCategory = (key: string) => {
    const ids = selected; setBulk(null);
    const prev = products.filter((p) => ids.includes(p.id) && (p.category ?? null) !== key).map((p) => ({ id: p.id, category: p.category ?? null }));
    if (prev.length === 0) { setMessage("Category already set"); return; }
    return run(() => supabase.from("products").update({ category: key }).in("id", prev.map((p) => p.id)), "Category updated", {
      text: "Category updated",
      run: async () => {
        for (const p of prev) {
          const { error } = await supabase.from("products").update({ category: p.category }).eq("id", p.id);
          if (error) return { error };
        }
        return { error: null };
      },
    });
  };
  const bulkPrice = async (percent: number) => {
    const ids = selected; setBulk(null);
    const prev = products.filter((p) => ids.includes(p.id)).map((p) => ({ id: p.id, price: p.price }));
    if (prev.length === 0) return;
    return run(async () => {
      for (const p of prev) {
        const next = Math.max(0, Math.round(p.price * (1 + percent / 100)));
        const { error } = await supabase.from("products").update({ price: next }).eq("id", p.id);
        if (error) return { error };
      }
      return { error: null };
    }, "Prices updated", {
      text: "Prices updated",
      run: async () => {
        for (const p of prev) {
          const { error } = await supabase.from("products").update({ price: p.price }).eq("id", p.id);
          if (error) return { error };
        }
        return { error: null };
      },
    });
  };
  const exportProducts = () => {
    const rows = products.map((p: any) => [p.title, p.sku || "", (p.price || 0) / 100, p.stock ?? 0, categoryLabel(p.category) || p.category || "", p.admin_hidden ? "Hidden by Parrel" : p.published ? "Published" : "Draft", p.description || "", (p.image_urls || []).join(" | ")]);
    const url = URL.createObjectURL(new Blob([toCsv(["Title", "SKU", "Price (NGN)", "Stock", "Category", "Status", "Description", "Pictures"], rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `parrel-products-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const bulkStock = async (mode: "zero" | "add5" | "add10" | "set10") => {
    const ids = selected; setBulk(null);
    const picked = products.filter((x) => ids.includes(x.id));
    const skipped = picked.filter((p) => p.product_variants?.length > 0).length;
    const prev = picked.filter((p) => !(p.product_variants?.length > 0)).map((p) => ({ id: p.id, stock: p.stock ?? 0 }));
    const ok = skipped > 0 ? `Stock updated. ${skipped} with variations skipped, change those one by one.` : "Stock updated";
    if (prev.length === 0) { setMessage(ok); return; }
    return run(async () => {
      for (const p of prev) {
        const next = mode === "zero" ? 0 : mode === "set10" ? 10 : p.stock + (mode === "add5" ? 5 : 10);
        const { error } = await supabase.from("products").update({ stock: next }).eq("id", p.id);
        if (error) return { error };
      }
      return { error: null };
    }, ok, {
      text: "Stock updated",
      run: async () => {
        for (const p of prev) {
          const { error } = await supabase.from("products").update({ stock: p.stock }).eq("id", p.id);
          if (error) return { error };
        }
        return { error: null };
      },
    });
  };
  const duplicate = async (p: any) => {
    const { id, created_at, updated_at, product_variants, rating_avg, rating_count, ...rest } = p;
    const { data: copy, error } = await supabase.from("products").insert({ ...rest, title: `${p.title} (copy)`, published: false }).select("id").single();
    if (error || !copy) { console.error(error); setMessage("Could not duplicate."); return; }
    const { data: vs } = await supabase.from("product_variants").select("*").eq("product_id", p.id);
    if (vs?.length) await supabase.from("product_variants").insert(vs.map(({ id: _i, created_at: _c, ...v }: any) => ({ ...v, product_id: copy.id })));
    setMessage("Duplicated as a draft");
    await load();
  };

  const allSelected = visible.length > 0 && visible.every((p) => selected.includes(p.id));
  const chips: { key: Filter; label: string }[] = [
    { key: "all", label: "All" }, { key: "published", label: "Published" }, { key: "draft", label: "Drafts" },
    { key: "low", label: "Low stock" }, { key: "out", label: "Out of stock" },
  ];

  if (loading) return <LoadingGate><DashboardPaneSkeleton /></LoadingGate>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-3">
        <div><h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight">Products</h2><p className="text-sm text-gray-500">Catalog, stock, prices and visibility.</p></div>
        <div className="flex gap-2">
          <button onClick={exportProducts} disabled={products.length === 0} className="flex-1 md:flex-none h-11 px-5 rounded-full text-sm font-semibold disabled:opacity-40 ui-glass">Export</button>
          <Link href="/dashboard/import" className="flex-1 md:flex-none h-11 px-5 rounded-full text-sm font-semibold flex items-center justify-center ui-glass">Import</Link>
          <Link href="/dashboard/products/new" className="flex-1 md:flex-none h-11 px-5 rounded-full ui-btn text-sm font-semibold flex items-center justify-center active:bg-blue-700 whitespace-nowrap">Add product</Link>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="p-10 md:p-16 text-center ui-card">
          <h3 className="text-2xl font-black mb-2">Let&apos;s build your catalog</h3>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">Add your first product with photos, or import an existing catalog.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/dashboard/products/new" className="h-12 px-6 rounded-full ui-btn font-semibold flex items-center justify-center">Add manually</Link>
            <Link href="/dashboard/import" className="h-12 px-6 rounded-full border border-gray-200 dark:border-gray-800 font-semibold flex items-center justify-center">Import catalog</Link>
          </div>
        </div>
      ) : (
        <>
          {/* Numbers at a glance */}
          <div className="ui-panel grid grid-cols-2 md:grid-cols-4 gap-3">
            {[["Products", String(products.length)], ["Units in stock", stats.units.toLocaleString()], ["Stock value", formatPrice(stats.value)], ["Needs attention", String(counts.low + counts.out)]].map(([k, v]) => (
              <div key={k} className="ui-tilecard"><p className="text-[13px] font-semibold text-gray-500 leading-snug">{k}</p><p className="mt-1.5 ui-num leading-none font-extrabold tracking-tight">{v}</p></div>
            ))}
          </div>

          <div className="flex gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, SKU or brand" className="flex-1 min-w-0 rounded-full px-5 h-12 text-[16px] outline-none focus:ring-2 focus:ring-blue-500 ui-glass" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="h-12 rounded-full px-4 text-sm font-semibold outline-none max-w-[44%] ui-glass">
              <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Name</option>
              <option value="price_high">Price high</option><option value="price_low">Price low</option><option value="stock_low">Stock low</option>
            </select>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
            {chips.map((c) => <button key={c.key} onClick={() => setFilter(c.key)} className={pill(filter === c.key)}>{c.label} <span className="opacity-60">{counts[c.key]}</span></button>)}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
            <button onClick={() => setCat("")} className={pill(!cat)}>Any category</button>
            {CATEGORIES.filter((c) => products.some((p) => p.category === c.key)).map((c) => <button key={c.key} onClick={() => setCat(cat === c.key ? "" : c.key)} className={pill(cat === c.key)}>{c.short || c.label}</button>)}
          </div>

          {(selected.length > 0 || undo) && (
            <div className="sticky top-[calc(var(--topbar-h,53px)+7.5rem)] md:top-2 z-30 flex flex-wrap items-center gap-2 bg-blue-50 dark:bg-[#10223d] border border-blue-100 dark:border-blue-900/50 rounded-2xl px-4 py-2.5 anim-pop">
              <span className="text-sm font-semibold mr-auto">{selected.length > 0 ? `${selected.length} selected` : undo?.text}</span>
              {selected.length > 0 && (
                <>
                  <button onClick={() => bulkPublish(true)} className="h-9 px-3 rounded-full text-sm font-semibold text-blue-700 dark:text-blue-300">Publish</button>
                  <button onClick={() => bulkPublish(false)} className="h-9 px-3 rounded-full text-sm font-semibold">Drafts</button>
                  <button onClick={() => setBulk("category")} className="h-9 px-3 rounded-full text-sm font-semibold">Category</button>
                  <button onClick={() => setBulk("price")} className="h-9 px-3 rounded-full text-sm font-semibold">Price</button>
                  <button onClick={() => setBulk("stock")} className="h-9 px-3 rounded-full text-sm font-semibold">Stock</button>
                  <button onClick={() => setConfirmDelete(selected)} className="h-9 px-3 rounded-full text-sm font-semibold text-red-600">Delete</button>
                </>
              )}
              <button onClick={undoLast} disabled={!undo || undoing} title={undo ? `Undo ${undo.text.toLowerCase()}` : "Nothing to undo yet"} className="h-9 px-3 rounded-full text-sm font-bold text-blue-700 dark:text-blue-300 disabled:opacity-40">{undoing ? "Undoing..." : "Undo"}</button>
              {selected.length > 0 ? (
                <button onClick={() => { setSelected([]); setUndo(null); }} className="h-9 px-3 rounded-full text-sm text-gray-500">Clear</button>
              ) : (
                <button onClick={() => setUndo(null)} className="h-9 px-3 rounded-full text-sm text-gray-500">Dismiss</button>
              )}
            </div>
          )}

          <div className="ui-card">
            <label className="flex items-center gap-3 px-4 h-12 border-b border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer">
              <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visible.map((p) => p.id))} aria-label="Select all" className="w-5 h-5 rounded" />
              <span>{visible.length} product{visible.length === 1 ? "" : "s"}</span>
            </label>
            {visible.length === 0 ? (
              <p className="p-12 text-center text-gray-500">No products match.</p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {visible.map((p) => {
                  const img = productImages(p)[0];
                  const stock = totalStock(p);
                  const hasVariants = p.product_variants?.length > 0;
                  const stockTone = stock <= 0 ? "text-red-600" : isLow(p) ? "text-orange-500" : "text-gray-500";
                  return (
                    <div key={p.id} className="p-3 md:p-4 flex items-center gap-3">
                      <input type="checkbox" checked={selected.includes(p.id)} onChange={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} aria-label={`Select ${p.title}`} className="w-5 h-5 shrink-0 rounded" />
                      <Link href={`/dashboard/products/${p.id}/edit`} className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 overflow-hidden shrink-0 flex items-center justify-center text-gray-400 text-[10px]">
                        {img ? <CachedImage src={img} alt="" className="w-full h-full object-cover" /> : "No photo"}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/dashboard/products/${p.id}/edit`} className="font-bold break-words block">{p.title}</Link>
                        <p className="text-sm text-gray-500 break-words">{formatPrice(p.price)}{p.category ? ` · ${categoryLabel(p.category)}` : ""}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`h-5 px-2 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center ${p.published ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"}`}>{p.admin_hidden ? "Hidden by Parrel" : p.published ? "Published" : "Draft"}</span>
                          {p.admin_hidden && <Link href={`/settings/help?about=${encodeURIComponent(`Hidden product ${p.title}`)}`} className="text-xs font-bold text-blue-500">{p.admin_hidden_note ? `${p.admin_hidden_note}. ` : ""}Ask for a review</Link>}
                          {hasVariants
                            ? <span className={`text-xs ${stockTone}`}>{stock} across {p.product_variants.length}</span>
                            : <label className={`flex items-center gap-1.5 text-xs ${stockTone}`}>Stock
                                <input type="number" min={0} defaultValue={p.stock} key={`${p.id}-${p.stock}`} onBlur={(e) => updateStock(p, e.target.value)} className="w-14 h-7 bg-gray-50 dark:bg-black border border-gray-200 dark:border-gray-700 rounded-full px-2 text-sm text-center outline-none text-gray-900 dark:text-gray-100" />
                              </label>}
                        </div>
                      </div>
                      <div data-row-menu className="relative shrink-0">
                        <button onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); const below = window.innerHeight - r.bottom; setMenuUp(below < 400 && r.top > below); setMenuFor(menuFor === p.id ? null : p.id); }} aria-label="Product actions" className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 active:bg-gray-100 dark:active:bg-gray-800">
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
                        </button>
                        {menuFor === p.id && (
                          <div className={`absolute right-0 ${menuUp ? "bottom-full mb-1" : "top-full mt-1"} w-52 ${MENU_CARD} z-40 anim-pop`}>
                            <PopRow label="Edit" hint="Change photos, price and details" onClick={() => router.push(`/dashboard/products/${p.id}/edit`)} />
                            <PopRow label={p.published ? "Move to drafts" : "Publish"} hint={p.published ? "Hide it from your store until you publish again" : "Show it in your store"} onClick={() => { setMenuFor(null); togglePublish(p); }} />
                            <PopRow label="View in store" hint="See it the way customers do" onClick={() => router.push(`/product/${p.id}`)} />
                            {p.published && <PopRow label="Share" onClick={() => { setMenuFor(null); setSharing(p.id); }} />}
                            <PopRow label="Duplicate" hint="Make a copy you can change" onClick={() => { setMenuFor(null); duplicate(p); }} />
                            <PopRow label="Delete" hint="This product will be deleted" danger onClick={() => { setMenuFor(null); setConfirmDelete([p.id]); }} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {bulk === "category" && <ChoiceSheet title="Move to a category" choices={CATEGORIES.map((c) => ({ label: c.label, onClick: () => bulkCategory(c.key) }))} onClose={() => setBulk(null)} />}
      {bulk === "price" && <ChoiceSheet title="Change prices" message={`For ${selected.length} selected product${selected.length === 1 ? "" : "s"}`} choices={[-30, -20, -10, 10, 20].map((n) => ({ label: `${n > 0 ? "Raise" : "Cut"} by ${Math.abs(n)}%`, onClick: () => bulkPrice(n) }))} onClose={() => setBulk(null)} />}
      {bulk === "stock" && <ChoiceSheet title="Change stock" message={`For ${selected.length} selected product${selected.length === 1 ? "" : "s"}. Products with variations are skipped.`} choices={[{ label: "Add 5 to each", onClick: () => bulkStock("add5") }, { label: "Add 10 to each", onClick: () => bulkStock("add10") }, { label: "Set each to 10", onClick: () => bulkStock("set10") }, { label: "Mark out of stock", onClick: () => bulkStock("zero") }]} onClose={() => setBulk(null)} />}
      {confirmDelete && <ChoiceSheet title={`Delete ${confirmDelete.length} product${confirmDelete.length > 1 ? "s" : ""}?`} message={`This removes the product${confirmDelete.length > 1 ? "s and their variations" : " and its variations"}. You can undo right after.`} choices={[{ label: "Delete", danger: true, onClick: () => remove(confirmDelete) }]} onClose={() => setConfirmDelete(null)} />}

      {message && <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-1/2 -translate-x-1/2 h-11 px-5 rounded-full toast-pill z-[120] text-[13.5px] flex items-center anim-pop">{message}</div>}
      {sharing && <ShareModal path={`/product/${sharing}`} title="Share product" onClose={() => setSharing(null)} />}
    </div>
  );
}

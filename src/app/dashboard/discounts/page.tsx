"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { confirmAsk } from "@/lib/confirm";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";

const field = "w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none focus:ring-2 focus:ring-blue-500";
const lbl = "block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1";

export default function DashboardDiscounts() {
  const router = useRouter();
  const supabase = createClient();
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [products, setProducts] = useState<{ id: string; title: string }[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("");
  const [expires, setExpires] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [productId, setProductId] = useState("");
  const [onePerCustomer, setOnePerCustomer] = useState(false);
  const [excludeSale, setExcludeSale] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");
    setStoreId(store.id);
    const [{ data }, { data: prods }] = await Promise.all([
      supabase.from("discounts").select("*").eq("store_id", store.id).order("created_at", { ascending: false }),
      supabase.from("products").select("id, title").eq("store_id", store.id).order("title"),
    ]);
    setDiscounts(data || []);
    setProducts(prods || []);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 2500);
    return () => clearTimeout(t);
  }, [message]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) return;
    const n = type === "percentage" ? parseInt(value) : Math.round(parseFloat(value) * 100);
    if (!n || n <= 0 || (type === "percentage" && n > 100)) return setMessage("Enter a valid value (percentages go up to 100).");
    const min = minOrder ? Math.round(parseFloat(minOrder) * 100) : 0;
    if (min < 0 || Number.isNaN(min)) return setMessage("Enter a valid minimum order.");
    const max = maxUses ? parseInt(maxUses) : null;
    if (max !== null && (!max || max < 1)) return setMessage("Usage limit must be 1 or more.");
    const { error } = await supabase.from("discounts").insert({
      store_id: storeId,
      code: code.toUpperCase().replace(/\s+/g, ""),
      discount_type: type,
      value: n,
      expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
      min_order: min,
      max_uses: max,
      one_per_customer: onePerCustomer,
      exclude_sale_items: excludeSale,
      product_id: productId || null,
    });
    if (error) return setMessage(error.code === "23505" ? "You already have a code with that name." : error.message);
    setCode(""); setValue(""); setExpires(""); setMinOrder(""); setMaxUses(""); setProductId(""); setOnePerCustomer(false); setExcludeSale(false);
    setMessage("Discount code created");
    load();
  };

  const toggle = async (d: any) => {
    setDiscounts((prev) => prev.map((x) => (x.id === d.id ? { ...x, is_active: !d.is_active } : x)));
    const { error } = await supabase.from("discounts").update({ is_active: !d.is_active }).eq("id", d.id);
    if (error) { setMessage("Could not update the code."); load(); }
  };

  const remove = async (id: string) => {
    if (!(await confirmAsk({ title: "Delete this discount code?", body: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
    await supabase.from("discounts").delete().eq("id", id);
    setMessage("Code deleted");
    load();
  };

  const copy = async (c: string) => {
    try { await navigator.clipboard.writeText(c); setMessage(`Copied ${c}`); } catch { setMessage("Could not copy."); }
  };

  const productTitle = (id: string) => products.find((p) => p.id === id)?.title || "one product";
  const expired = (d: any) => !!d.expires_at && new Date(d.expires_at).getTime() <= Date.now();
  const spent = (d: any) => d.max_uses != null && (d.uses_count || 0) >= d.max_uses;
  const rules = (d: any) => {
    const r: string[] = [];
    if (d.product_id) r.push(`Only ${productTitle(d.product_id)}`);
    if (d.min_order > 0) r.push(`Minimum order ${formatPrice(d.min_order)}`);
    if (d.expires_at) r.push(`${expired(d) ? "Expired" : "Ends"} ${new Date(d.expires_at).toLocaleDateString()}`);
    r.push(d.max_uses != null ? `Used ${d.uses_count || 0} of ${d.max_uses}` : `Used ${d.uses_count || 0} times`);
    if (d.one_per_customer) r.push("One use per customer");
    if (d.exclude_sale_items) r.push("Not on sale items");
    return r;
  };

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;
  const active = discounts.filter((d) => d.is_active && !expired(d) && !spent(d)).length;

  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold">Discount codes</h2><p className="text-sm text-gray-500">Promo codes customers can use at checkout. {active} working of {discounts.length}.</p></div>

      <form onSubmit={create} className="bg-white dark:bg-[#0B0B33] p-5 rounded-3xl border border-gray-200 dark:border-gray-800 space-y-4">
        <div className="grid gap-4 md:grid-cols-[1fr_180px_140px_auto] items-end">
          <div><label className={lbl}>Code</label><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required placeholder="SUMMER10" className={`${field} font-mono`} /></div>
          <div><label className={lbl}>Type</label><select value={type} onChange={(e) => setType(e.target.value)} className={field}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₦)</option></select></div>
          <div><label className={lbl}>{type === "percentage" ? "Percent off" : "Naira off"}</label><input type="number" min="1" step={type === "percentage" ? 1 : 0.01} value={value} onChange={(e) => setValue(e.target.value)} required className={field} /></div>
          <button type="submit" className="bg-black dark:bg-white text-white dark:text-black h-11 px-6 rounded-full inline-flex items-center justify-center font-semibold text-sm hover:opacity-85">Create</button>
        </div>

        <button type="button" onClick={() => setShowRules((v) => !v)} className="text-sm font-semibold text-blue-600 dark:text-blue-400">{showRules ? "Hide rules" : "Add rules (expiry, minimum order, limits)"}</button>

        {showRules && (
          <div className="grid gap-4 md:grid-cols-2">
            <div><label className={lbl}>Ends on</label><input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className={field} /></div>
            <div><label className={lbl}>Minimum order (₦)</label><input type="number" min="0" step="0.01" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="No minimum" className={field} /></div>
            <div><label className={lbl}>Total uses allowed</label><input type="number" min="1" step="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Unlimited" className={field} /></div>
            <div><label className={lbl}>Applies to</label><select value={productId} onChange={(e) => setProductId(e.target.value)} className={field}><option value="">Everything in my store</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
            <label className="flex items-center gap-3 text-sm font-semibold min-h-[44px]"><input type="checkbox" className="w-5 h-5" checked={onePerCustomer} onChange={(e) => setOnePerCustomer(e.target.checked)} />One use per customer</label>
            <label className="flex items-center gap-3 text-sm font-semibold min-h-[44px]"><input type="checkbox" className="w-5 h-5" checked={excludeSale} onChange={(e) => setExcludeSale(e.target.checked)} />Do not apply to items already on sale</label>
          </div>
        )}
      </form>

      <div className="bg-white dark:bg-[#0B0B33] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {discounts.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-sm">No discount codes yet. Create your first code above.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {discounts.map((d) => {
              const status = expired(d) ? "Expired" : spent(d) ? "Used up" : d.is_active ? "Active" : "Disabled";
              return (
                <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button onClick={() => copy(d.code)} title="Copy code" className="font-mono font-black text-lg hover:opacity-70">{d.code}</button>
                    <p className="text-sm text-gray-500">{d.discount_type === "percentage" ? `${d.value}% off` : `${formatPrice(d.value)} off`}</p>
                    <p className="text-xs text-gray-400 mt-1">{rules(d).join(" · ")}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => toggle(d)} aria-label="Toggle code" className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors ${d.is_active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${d.is_active ? "translate-x-5" : ""}`} /></button>
                    <span className="text-xs font-semibold w-16 text-gray-500">{status}</span>
                    <button onClick={() => remove(d.id)} className="text-sm font-semibold text-red-500 hover:text-red-600">Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {message && <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[120] text-sm font-semibold anim-pop">{message}</div>}
    </div>
  );
}

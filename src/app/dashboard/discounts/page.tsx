"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";

const field = "w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none focus:ring-2 focus:ring-blue-500";

export default function DashboardDiscounts() {
  const router = useRouter();
  const supabase = createClient();
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");
    setStoreId(store.id);
    const { data } = await supabase.from("discounts").select("*").eq("store_id", store.id).order("created_at", { ascending: false });
    setDiscounts(data || []);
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
    const { error } = await supabase.from("discounts").insert({ store_id: storeId, code: code.toUpperCase().replace(/\s+/g, ""), discount_type: type, value: n });
    if (error) return setMessage(error.message);
    setCode(""); setValue("");
    setMessage("Discount code created");
    load();
  };

  const toggle = async (d: any) => {
    setDiscounts((prev) => prev.map((x) => (x.id === d.id ? { ...x, is_active: !d.is_active } : x)));
    const { error } = await supabase.from("discounts").update({ is_active: !d.is_active }).eq("id", d.id);
    if (error) { setMessage("Could not update the code."); load(); }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this discount code?")) return;
    await supabase.from("discounts").delete().eq("id", id);
    setMessage("Code deleted");
    load();
  };

  const copy = async (c: string) => {
    try { await navigator.clipboard.writeText(c); setMessage(`Copied ${c}`); } catch { setMessage("Could not copy."); }
  };

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;
  const active = discounts.filter((d) => d.is_active).length;

  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold">Discount codes</h2><p className="text-sm text-gray-500">Promo codes customers can use at checkout. {active} active of {discounts.length}.</p></div>

      <form onSubmit={create} className="bg-white dark:bg-[#16181C] p-5 rounded-3xl border border-gray-200 dark:border-gray-800 grid gap-4 md:grid-cols-[1fr_180px_140px_auto] items-end">
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Code</label><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required placeholder="SUMMER10" className={`${field} font-mono`} /></div>
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Type</label><select value={type} onChange={(e) => setType(e.target.value)} className={field}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₦)</option></select></div>
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">{type === "percentage" ? "Percent off" : "Naira off"}</label><input type="number" min="1" step={type === "percentage" ? 1 : 0.01} value={value} onChange={(e) => setValue(e.target.value)} required className={field} /></div>
        <button type="submit" className="bg-black dark:bg-white text-white dark:text-black h-11 px-6 rounded-full inline-flex items-center justify-center font-semibold text-sm hover:opacity-85">Create</button>
      </form>

      <div className="bg-white dark:bg-[#16181C] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {discounts.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-sm">No discount codes yet. Create your first code above.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {discounts.map((d) => (
              <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <button onClick={() => copy(d.code)} title="Copy code" className="font-mono font-black text-lg hover:opacity-70">{d.code}</button>
                  <p className="text-sm text-gray-500">{d.discount_type === "percentage" ? `${d.value}% off` : `${formatPrice(d.value)} off`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => toggle(d)} aria-label="Toggle code" className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors ${d.is_active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${d.is_active ? "translate-x-5" : ""}`} /></button>
                  <span className="text-xs font-semibold w-14 text-gray-500">{d.is_active ? "Active" : "Disabled"}</span>
                  <button onClick={() => remove(d.id)} className="text-sm font-semibold text-red-500 hover:text-red-600">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {message && <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[120] text-sm font-semibold anim-pop">{message}</div>}
    </div>
  );
}

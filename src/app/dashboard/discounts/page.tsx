"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function DashboardDiscounts() {
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [code, setCode] = useState("");
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("");

  const router = useRouter();
  const supabase = createClient();

  const fetchDiscounts = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!store) return;
    setStoreId(store.id);

    const { data } = await supabase.from("discounts").select("*").eq("store_id", store.id).order("created_at", { ascending: false });
    if (data) setDiscounts(data);
    
    setLoading(false);
  };

  useEffect(() => {
    fetchDiscounts();
  }, [router, supabase]);

  const createDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) return;

    // Convert percentage or Naira to integer kobo/cents
    const intValue = type === "percentage" ? parseInt(value) : Math.round(parseFloat(value) * 100);

    const { error } = await supabase.from("discounts").insert({
      store_id: storeId,
      code: code.toUpperCase().replace(/\s+/g, ''),
      discount_type: type,
      value: intValue,
    });

    if (!error) {
      setCode("");
      setValue("");
      fetchDiscounts();
    } else {
      alert(error.message);
    }
  };

  const toggleActive = async (id: string, currentStatus: boolean) => {
    await supabase.from("discounts").update({ is_active: !currentStatus }).eq("id", id);
    fetchDiscounts();
  };

  const deleteDiscount = async (id: string) => {
    if (!confirm("Delete this discount code?")) return;
    await supabase.from("discounts").delete().eq("id", id);
    fetchDiscounts();
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading discounts...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Discount Codes</h2>
        <p className="text-sm text-gray-500">Create promo codes to boost sales.</p>
      </div>

      <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
        <form onSubmit={createDiscount} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-xs text-gray-500 mb-1">Code (e.g. SUMMER10)</label>
            <input type="text" value={code} onChange={e => setCode(e.target.value.toUpperCase())} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm outline-none font-mono" />
          </div>
          <div className="w-full md:w-40">
            <label className="block text-xs text-gray-500 mb-1">Type</label>
            <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm outline-none">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₦)</option>
            </select>
          </div>
          <div className="w-full md:w-32">
            <label className="block text-xs text-gray-500 mb-1">Value</label>
            <input type="number" value={value} onChange={e => setValue(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm outline-none" />
          </div>
          <button type="submit" className="w-full md:w-auto bg-black dark:bg-white text-white dark:text-black px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-gray-800 dark:hover:bg-gray-200">
            Create
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
        {discounts.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No discount codes yet.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {discounts.map((d) => (
              <div key={d.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-lg">{d.code}</p>
                  <p className="text-sm text-gray-500">
                    {d.discount_type === 'percentage' ? `${d.value}% off` : `₦${(d.value/100).toLocaleString()} off`}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <button onClick={() => toggleActive(d.id, d.is_active)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${d.is_active ? 'bg-green-100 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                    {d.is_active ? 'Active' : 'Disabled'}
                  </button>
                  <button onClick={() => deleteDiscount(d.id)} className="text-red-500 text-sm hover:underline">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
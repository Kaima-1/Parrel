"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/format";
import { FILTERS, STATUS_BADGE, STATUS_LABEL, orderNumber } from "@/lib/orders";

export default function MyOrdersPage() {
  const router = useRouter();
  const supabase = createClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login?next=/orders");
      const { data, error } = await supabase
        .from("orders")
        .select("*, stores:store_id ( name, handle ), order_items ( id, title, image_url, quantity, unit_price, variant_name )")
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false });
      if (error) console.error(error);
      setOrders((data || []).map((o: any) => ({ ...o, stores: Array.isArray(o.stores) ? o.stores[0] : o.stores })));
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) || FILTERS[0];
    return orders.filter((o) => f.match(o.status));
  }, [orders, filter]);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-28 md:pb-8">
        <div className="w-full max-w-3xl mx-auto">
          <h1 className="text-2xl md:text-3xl font-black mb-1">My orders</h1>
          <p className="text-sm text-gray-500 mb-5">Track what you bought, confirm delivery and leave reviews.</p>

          <div className="flex gap-2 overflow-x-auto no-scrollbar mb-5">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)} className={`h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${filter === f.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800"}`}>
                {f.label} <span className="opacity-60">{orders.filter((o) => f.match(o.status)).length}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <LoadingGate><ListRowsSkeleton rows={4} /></LoadingGate>
          ) : visible.length === 0 ? (
            <div className="bg-white dark:bg-[#0A084B] p-12 text-center rounded-3xl border border-gray-200 dark:border-gray-800 text-gray-500">
              {orders.length === 0 ? <>You have not ordered anything yet. <Link href="/explore" className="text-blue-500 font-semibold">Start exploring</Link></> : "No orders in this list."}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((o) => {
                const items = o.order_items || [];
                return (
                  <Link key={o.id} href={`/orders/${o.id}`} className="block bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 p-4 hover:border-gray-400 dark:hover:border-gray-600 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-gray-500">{orderNumber(o)}</p>
                        <p className="font-bold truncate">{o.stores?.name || "Store"}</p>
                        <p className="text-xs text-gray-500">{new Date(o.created_at).toLocaleDateString()} · {items.length} item{items.length === 1 ? "" : "s"}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold">{formatPrice(o.total)}</p>
                        <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGE[o.status] || ""}`}>{STATUS_LABEL[o.status] || o.status}</span>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3 overflow-hidden">
                      {items.slice(0, 5).map((i: any) => (
                        <div key={i.id} className="w-14 h-14 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0"><ProductImage url={i.image_url} /></div>
                      ))}
                      {items.length > 5 && <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-sm font-semibold text-gray-500 shrink-0">+{items.length - 5}</div>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

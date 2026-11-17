"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";

const STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
const BADGE: Record<string, string> = {
  delivered: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  shipped: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  processing: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
};

export default function DashboardOrders() {
  const router = useRouter();
  const supabase = createClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const fetchOrders = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");

    const { data } = await supabase
      .from("orders")
      .select(`*, profiles:buyer_id ( display_name, username, phone ), order_items!inner ( quantity, unit_price, products!inner ( title, store_id ) )`)
      .eq("order_items.products.store_id", store.id)
      .order("created_at", { ascending: false });

    const unique = Array.from(new Map((data || []).map((o: any) => [o.id, o])).values());
    setOrders(unique);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 2200);
    return () => clearTimeout(t);
  }, [message]);

  const status = (o: any) => o.shipping_status || "pending";

  const updateStatus = async (orderId: string, next: string) => {
    const before = orders;
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, shipping_status: next } : o)));
    const { error } = await supabase.from("orders").update({ shipping_status: next }).eq("id", orderId);
    if (error) { console.error(error); setOrders(before); setMessage("Could not update the order."); return; }
    setMessage(`Order marked as ${next}`);
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    STATUSES.forEach((s) => { c[s] = orders.filter((o) => status(o) === s).length; });
    return c;
  }, [orders]);

  const revenue = useMemo(() => orders.filter((o) => status(o) !== "cancelled").reduce((n, o) => n + (o.total || 0), 0), [orders]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== "all" && status(o) !== filter) return false;
      if (!q) return true;
      const ref = (o.reference || o.id.split("-")[0]).toLowerCase();
      return ref.includes(q) || o.profiles?.display_name?.toLowerCase().includes(q) || o.profiles?.username?.toLowerCase().includes(q);
    });
  }, [orders, filter, search]);

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;

  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold">Orders</h2><p className="text-sm text-gray-500">Track incoming orders and fulfillment.</p></div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Orders", value: counts.all },
          { label: "To fulfill", value: counts.pending + counts.processing },
          { label: "Revenue", value: formatPrice(revenue) },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-[#16181C] p-3 md:p-4 rounded-3xl border border-gray-200 dark:border-gray-800">
            <p className="text-[11px] md:text-xs text-gray-500 uppercase tracking-wider">{k.label}</p>
            <p className="text-lg md:text-2xl font-black mt-1 truncate">{k.value}</p>
          </div>
        ))}
      </div>

      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by order number or customer" className="w-full bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-full px-4 h-11 text-[16px] outline-none focus:ring-2 focus:ring-blue-500" />
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {["all", ...STATUSES].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap capitalize transition-colors ${filter === s ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800"}`}>
            {s} <span className="opacity-60">{counts[s]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-[#16181C] p-12 text-center rounded-3xl border border-gray-200 dark:border-gray-800 text-gray-500">{orders.length === 0 ? "No orders yet. Share your store to get your first sale." : "No orders match."}</div>
      ) : (
        <div className="space-y-3">
          {visible.map((order) => {
            const isOpen = open === order.id;
            const items = order.order_items || [];
            return (
              <div key={order.id} className="bg-white dark:bg-[#16181C] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : order.id)} className="w-full p-4 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-[#1a1d22] transition-colors">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-gray-500">#{order.reference || order.id.split("-")[0].toUpperCase()}</p>
                    <p className="font-semibold truncate">{order.profiles?.display_name || "Customer"}</p>
                    <p className="text-xs text-gray-500">{new Date(order.created_at).toLocaleDateString()} · {items.length} item{items.length === 1 ? "" : "s"}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">{formatPrice(order.total)}</p>
                    <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${BADGE[status(order)] || BADGE.pending}`}>{status(order)}</span>
                  </div>
                  <svg className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100 dark:border-gray-800 p-4 grid md:grid-cols-3 gap-5 anim-fade">
                    <div className="md:col-span-2 space-y-3">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Items</h4>
                      {items.map((item: any, i: number) => (
                        <div key={i} className="flex justify-between text-sm gap-3">
                          <div className="min-w-0"><p className="font-semibold truncate">{item.products?.title}</p><p className="text-gray-500">Qty {item.quantity}</p></div>
                          <p className="font-medium shrink-0">{formatPrice(item.unit_price * item.quantity)}</p>
                        </div>
                      ))}
                      <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-between font-bold"><span>Total</span><span>{formatPrice(order.total)}</span></div>
                      <label className="flex items-center gap-3 pt-2 text-sm">
                        <span className="font-semibold">Fulfillment</span>
                        <select value={status(order)} onChange={(e) => updateStatus(order.id, e.target.value)} className="bg-gray-50 dark:bg-black border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm capitalize outline-none">
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="bg-gray-50 dark:bg-black/30 p-4 rounded-xl space-y-2 text-sm">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Delivery</h4>
                      <p className="font-semibold">{order.profiles?.display_name || "Customer"}</p>
                      <p className="text-gray-500">{order.profiles?.phone || order.phone || "No phone"}</p>
                      <p className="bg-white dark:bg-[#16181C] p-3 rounded-lg border border-gray-100 dark:border-gray-800 break-words">{order.shipping_address || "No address"}</p>
                      {order.buyer_id && <Link href={`/chat?sellerId=${order.buyer_id}`} className="block text-center py-2 rounded-lg border border-gray-200 dark:border-gray-700 font-semibold hover:bg-gray-100 dark:hover:bg-gray-800">Message customer</Link>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {message && <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[120] text-sm font-semibold anim-pop">{message}</div>}
    </div>
  );
}

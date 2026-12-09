"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { OrderCardsSkeleton } from "@/components/ui/PageSkeletons";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/format";
import { FILTERS, STATUS_BADGE, STATUS_LABEL, orderNumber } from "@/lib/orders";
import { getCache, setCache } from "@/lib/cache";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import { useScrollRestore } from "@/hooks/useScrollRestore";
import PullToRefresh from "@/components/ui/PullToRefresh";

const CACHE = "orders";

export default function MyOrdersPage() {
  const router = useRouter();
  const supabase = createClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  // The last order list is painted before the network answers, so coming back never shows an empty screen
  useIsoLayoutEffect(() => {
    const c = getCache<{ orders: any[] }>(CACHE);
    if (c?.orders) { setOrders(c.orders); setLoading(false); }
  }, []);
  useScrollRestore("orders", !loading);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) { router.push("/login?next=/orders"); return; }
    const { data, error } = await supabase
      .from("orders")
      .select("*, stores:store_id ( name, handle ), order_items ( id, title, image_url, quantity, unit_price, variant_name )")
      .eq("buyer_id", user.id)
      .order("created_at", { ascending: false });
    if (error) console.error(error);
    const rows = (data || []).map((o: any) => ({ ...o, stores: Array.isArray(o.stores) ? o.stores[0] : o.stores }));
    setOrders(rows);
    setCache(CACHE, { orders: rows });
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) || FILTERS[0];
    return orders.filter((o) => f.match(o.status));
  }, [orders, filter]);

  return (
    <div className="flex flex-col md:flex-row min-h-screen ui-page transition-colors">
      <PullToRefresh onRefresh={load} />
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 px-4 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+16px)] md:pt-8 pb-28 md:pb-8">
        <div className="w-full max-w-3xl mx-auto">
          <Link href="/settings" aria-label="Back to settings" className="ui-btn-ghost w-10 h-10 mb-3 !p-0 md:hidden"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></Link>
          <h1 className="text-[26px] md:text-3xl font-extrabold tracking-tight mb-1">My orders</h1>
          <p className="text-sm text-gray-500 mb-5">Track what you bought, confirm delivery and leave reviews.</p>

          <div className="flex gap-2 overflow-x-auto no-scrollbar mb-5">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="ui-chip"><Skeleton className="h-4 w-12" /></div>
              ))
            ) : (
              FILTERS.map((f) => (
                <button key={f.key} onClick={() => setFilter(f.key)} className={`ui-chip ${filter === f.key ? "on !text-[var(--accent)]" : ""}`}>
                  {f.label} <span className="opacity-60">{orders.filter((o) => f.match(o.status)).length}</span>
                </button>
              ))
            )}
          </div>

          {loading ? (
            <LoadingGate><OrderCardsSkeleton /></LoadingGate>
          ) : visible.length === 0 ? (
            <div className="p-12 text-center text-gray-500 ui-card">
              {orders.length === 0 ? <>You have not ordered anything yet. <Link href="/explore" className="text-blue-500 font-semibold">Start exploring</Link></> : "No orders in this list."}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((o) => {
                const items = o.order_items || [];
                return (
                  <Link key={o.id} href={`/orders/${o.id}`} className="block p-4 hover:border-gray-400 dark:hover:border-gray-600 transition-colors ui-card">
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

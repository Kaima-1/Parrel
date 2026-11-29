"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { formatPrice } from "@/lib/format";
import { toCsv } from "@/lib/importRules";

type Sort = "spent" | "orders" | "recent";

export default function DashboardCustomers() {
  const router = useRouter();
  const supabase = createClient();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("spent");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
      if (!store) return router.push("/store/create");

      const { data } = await supabase
        .from("orders")
        .select("buyer_id, total, created_at")
        .eq("store_id", store.id)
        .in("status", ["paid", "packed", "shipped", "delivered", "completed"]);

      // orders.buyer_id points at auth.users, not profiles, so the buyers are loaded in a second query
      const buyerIds = Array.from(new Set((data || []).map((o: any) => o.buyer_id).filter(Boolean)));
      const people = new Map<string, any>();
      if (buyerIds.length > 0) {
        const { data: rows } = await supabase.from("profiles").select("id, display_name, phone, username, avatar_url").in("id", buyerIds);
        (rows || []).forEach((r: any) => people.set(r.id, r));
      }

      const map = new Map<string, any>();
      (data || []).forEach((order: any) => {
        const buyer: any = people.get(order.buyer_id);
        if (!buyer) return;
        const existing = map.get(order.buyer_id);
        if (existing) {
          existing.totalSpent += order.total;
          existing.orderCount += 1;
          if (order.created_at > existing.lastOrder) existing.lastOrder = order.created_at;
        } else {
          map.set(order.buyer_id, {
            id: order.buyer_id,
            name: buyer.display_name || buyer.username || "Unknown",
            username: buyer.username,
            avatar: buyer.avatar_url,
            phone: buyer.phone || "No phone",
            totalSpent: order.total,
            orderCount: 1,
            lastOrder: order.created_at,
          });
        }
      });
      setCustomers(Array.from(map.values()));
      setLoading(false);
    })();
  }, [router, supabase]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.username?.toLowerCase().includes(q));
    return [...list].sort((a, b) => sort === "orders" ? b.orderCount - a.orderCount : sort === "recent" ? b.lastOrder.localeCompare(a.lastOrder) : b.totalSpent - a.totalSpent);
  }, [customers, search, sort]);

  const exportCustomers = () => {
    const rows = visible.map((c: any) => [c.name, c.username ? `@${c.username}` : "", c.orderCount, c.totalSpent / 100, new Date(c.lastOrder).toLocaleDateString()]);
    const url = URL.createObjectURL(new Blob([toCsv(["Customer", "Username", "Orders", "Total spent (NGN)", "Last order"], rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `parrel-customers-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const totalRevenue = customers.reduce((n, c) => n + c.totalSpent, 0);
  const repeat = customers.filter((c) => c.orderCount > 1).length;

  if (loading) return <LoadingGate><DashboardSkeleton /></LoadingGate>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">Customers</h2><p className="text-sm text-gray-500">People who bought from your store.</p></div><button onClick={exportCustomers} disabled={customers.length === 0} className="h-10 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold shrink-0 disabled:opacity-40">Export CSV</button></div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Customers", value: customers.length },
          { label: "Repeat buyers", value: repeat },
          { label: "Total spent", value: formatPrice(totalRevenue) },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-[#0A084B] p-3 md:p-4 rounded-3xl border border-gray-200 dark:border-gray-800">
            <p className="text-[11px] md:text-xs text-gray-500 uppercase tracking-wider">{k.label}</p>
            <p className="text-lg md:text-2xl font-black mt-1 truncate">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers" className="flex-1 bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-full px-4 h-11 text-[16px] outline-none focus:ring-2 focus:ring-blue-500" />
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-full px-4 h-11 text-[16px] outline-none sm:w-48">
          <option value="spent">Top spenders</option>
          <option value="orders">Most orders</option>
          <option value="recent">Most recent</option>
        </select>
      </div>

      <div className="bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {visible.length === 0 ? (
          <div className="p-12 text-center text-gray-500">{customers.length === 0 ? "No customers yet." : "No customers match."}</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {visible.map((c) => (
              <div key={c.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar url={c.avatar} name={c.name} size={44} userId={c.id} username={c.username} />
                  <div className="min-w-0"><p className="font-bold truncate">{c.name}</p><p className="text-sm text-gray-500 truncate">@{c.username} · {c.phone}</p></div>
                </div>
                <div className="flex items-center gap-5 text-sm">
                  <div><p className="text-xs text-gray-500 uppercase tracking-wider">Orders</p><p className="font-semibold">{c.orderCount}</p></div>
                  <div><p className="text-xs text-gray-500 uppercase tracking-wider">Spent</p><p className="font-bold text-green-600 dark:text-green-400">{formatPrice(c.totalSpent)}</p></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

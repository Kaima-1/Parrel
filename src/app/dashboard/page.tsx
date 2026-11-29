"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import StoreLinkCard from "@/features/dashboard/StoreLinkCard";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ShareModal from "@/components/ui/ShareModal";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

export default function DashboardOverview() {
  const [kpis, setKpis] = useState({ revenue: 0, orders: 0, customers: 0, low_stock: 0 });
  const [salesData, setSalesData] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<any>(null);
  const [setup, setSetup] = useState({ products: 0, zones: 0 });
  const [sharing, setSharing] = useState(false);
  const [todo, setTodo] = useState({ toPack: 0, toShip: 0, disputes: 0, balance: 0 });
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchTodo = async (storeId: string) => {
      const [{ count: toPack }, { count: toShip }, { data: orderIds }, { data: bal }] = await Promise.all([
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("status", "paid"),
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("status", "packed"),
        supabase.from("orders").select("id").eq("store_id", storeId).eq("status", "refund_requested"),
        supabase.rpc("seller_balance", { p_store: storeId }),
      ]);
      setTodo({ toPack: toPack || 0, toShip: toShip || 0, disputes: orderIds?.length || 0, balance: bal?.available || 0 });
    };
    const fetchAnalytics = async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");

      const { data: store } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
      if (!store) {
        router.push("/store/create");
        return;
      }
      setStore(store); if (store?.id) fetchTodo(store.id);
      const [{ count: productCount }, { count: zoneCount }] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", store.id),
        supabase.from("delivery_zones").select("id", { count: "exact", head: true }).eq("store_id", store.id),
      ]);
      setSetup({ products: productCount || 0, zones: zoneCount || 0 });

      // 1. Fetch KPIs
      const { data: kpiData } = await supabase.rpc("get_seller_kpis", { seller_id: user.id });
      if (kpiData) setKpis(kpiData);

      // 2. Daily sales are loaded by the effect below, so the 7 or 30 day choice can change them

      // 3. Fetch Top Products
      const { data: topProds } = await supabase.rpc("get_top_products", { seller_id: user.id });
      if (topProds) setTopProducts(topProds);

      setLoading(false);
    };
    fetchAnalytics();
  }, [router, supabase]);

  const [range, setRange] = useState<7 | 30>(7);
  useEffect(() => {
    let live = true;
    supabase.rpc("seller_sales_range", { p_days: range }).then(({ data }: any) => {
      if (!live || !data) return;
      setSalesData(data.map((d: any) => ({ sale_date: new Date(d.day).toLocaleDateString(undefined, { day: "numeric", month: "short" }), total_amount: d.revenue / 100, orders: d.orders })));
    });
    return () => { live = false; };
  }, [range, supabase]);

  const aov = kpis.orders > 0 ? (kpis.revenue / kpis.orders) / 100 : 0;

  if (loading) return <div className="animate-pulse space-y-4"><div className="h-24 bg-gray-200 dark:bg-gray-800 rounded-3xl w-full"></div></div>;

  const checklist = [
    { label: "Add your store logo and banner", done: !!(store?.logo_url || store?.banner_url), href: "/dashboard/settings" },
    { label: "Add your first product", done: setup.products > 0, href: "/dashboard/products/new" },
    { label: "Set up a delivery zone", done: setup.zones > 0, href: "/dashboard/settings" },
    { label: "Make your store public", done: !!store?.published, href: "/dashboard/settings" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-4 md:space-y-6">
      {store?.handle && <StoreLinkCard handle={store.handle} published={!!store.published} />}
      {(todo.toPack > 0 || todo.toShip > 0 || todo.disputes > 0 || todo.balance > 0) && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { n: todo.toPack, label: "Paid orders to pack", href: "/dashboard/orders", hot: todo.toPack > 0 },
            { n: todo.toShip, label: "Packed, ready to ship", href: "/dashboard/orders", hot: todo.toShip > 0 },
            { n: todo.disputes, label: "Refund requests", href: "/dashboard/orders", hot: todo.disputes > 0 },
            { n: `₦${(todo.balance / 100).toLocaleString()}`, label: "Available to withdraw", href: "/dashboard/payouts", hot: false },
          ].map((t) => (
            <Link key={t.label} href={t.href} className={`p-4 rounded-3xl border transition-colors ${t.hot ? "bg-orange-50 dark:bg-orange-900/10 border-orange-300 dark:border-orange-900" : "bg-white dark:bg-[#0A084B] border-gray-200 dark:border-gray-800"}`}>
              <p className="text-xl font-black truncate">{t.n}</p>
              <p className="text-xs text-gray-500">{t.label}</p>
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div><h2 className="text-xl md:text-2xl font-black">Welcome back</h2><p className="text-sm text-gray-500">Here is how {store?.name} is doing.</p></div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/products/new" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">Add product</Link>
          <Link href={`/store/${store?.handle}`} className="px-4 py-2 rounded-xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800">View storefront</Link>
          <button onClick={() => setSharing(true)} className="px-4 py-2 rounded-xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800">Share store</button>
        </div>
      </div>

      {doneCount < checklist.length && (
        <div className="bg-white dark:bg-[#0A084B] p-5 rounded-3xl border border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-3"><h3 className="font-bold">Get your store ready</h3><span className="text-xs font-semibold text-gray-500">{doneCount} of {checklist.length}</span></div>
          <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 mb-4 overflow-hidden"><div className="h-full bg-green-500 transition-all" style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
          <div className="space-y-2">
            {checklist.map((c) => (
              <Link key={c.label} href={c.href} className="flex items-center gap-3 text-sm hover:opacity-80">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${c.done ? "bg-green-500 text-white" : "border-2 border-gray-300 dark:border-gray-600"}`}>{c.done ? "✓" : ""}</span>
                <span className={c.done ? "line-through text-gray-400" : "font-medium"}>{c.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* KPI Cards - Tight Grid for Mobile */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white dark:bg-[#0A084B] p-3 md:p-5 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Revenue</h3>
          <p className="text-lg md:text-2xl font-black truncate">₦{(kpis.revenue / 100).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-[#0A084B] p-3 md:p-5 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Orders</h3>
          <p className="text-lg md:text-2xl font-black">{kpis.orders}</p>
        </div>
        <div className="bg-white dark:bg-[#0A084B] p-3 md:p-5 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Customers</h3>
          <p className="text-lg md:text-2xl font-black">{kpis.customers}</p>
        </div>
        <div className="bg-white dark:bg-[#0A084B] p-3 md:p-5 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Avg Order</h3>
          <p className="text-lg md:text-2xl font-black truncate">₦{aov.toLocaleString()}</p>
        </div>
      </div>

      {/* Alert Bar */}
      {kpis.low_stock > 0 && (
        <Link href="/dashboard/products" className="block bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-900/50 p-3 rounded-xl">
          <p className="text-sm font-medium text-orange-800 dark:text-orange-300 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            You have {kpis.low_stock} product(s) running low on stock. Click to review.
          </p>
        </Link>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        
        {/* Revenue Chart */}
        <div className="bg-white dark:bg-[#0A084B] p-4 md:p-6 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm md:text-base text-gray-900 dark:text-white">Revenue Trend ({range} Days)</h3>
            <div className="flex rounded-full border border-gray-200 dark:border-gray-700 p-0.5 text-xs font-semibold">
              {([7, 30] as const).map((d) => <button key={d} onClick={() => setRange(d)} className={`px-3 h-7 rounded-full ${range === d ? "bg-black text-white dark:bg-white dark:text-black" : "text-gray-500"}`}>{d} days</button>)}
            </div>
          </div>
          <div className="h-56 md:h-72 w-full">
            {salesData.every((d: any) => !d.total_amount) ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-500">No sales yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salesData} margin={{ top: 5, right: 0, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} vertical={false} />
                  <XAxis dataKey="sale_date" stroke="#6B7280" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#6B7280" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value) => `₦${value}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                    formatter={(value: any) => [`₦${value.toLocaleString()}`, 'Revenue']}
                  />
                  <Line type="monotone" dataKey="total_amount" stroke="#3B82F6" strokeWidth={3} dot={{ r: 3, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Top Products Chart */}
        <div className="bg-white dark:bg-[#0A084B] p-4 md:p-6 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="font-bold text-sm md:text-base mb-4 text-gray-900 dark:text-white">Top Selling Products</h3>
          <div className="h-56 md:h-72 w-full">
            {topProducts.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-500">No products sold yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} horizontal={false} />
                  <XAxis type="number" stroke="#6B7280" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis dataKey="product_name" type="category" stroke="#6B7280" fontSize={10} tickLine={false} axisLine={false} width={80} tickFormatter={(value) => value.length > 10 ? value.substring(0, 10) + '...' : value} />
                  <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ backgroundColor: '#1F2937', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                    formatter={(value: any) => [`${value} sold`, 'Qty']}
                  />
                  <Bar dataKey="total_sold" fill="#10B981" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>
      {sharing && store && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

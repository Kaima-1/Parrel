"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ShareModal from "@/components/ui/ShareModal";
import { BarRow, Panel, Spark, Tile, Icon } from "@/components/ui/Surface";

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

  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  // Store visits and product views come from the visit counter (script 127); until it is installed these stay at zero
  const [visits, setVisits] = useState({ store: 0, product: 0 });
  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("my_view_stats", { p_days: range });
      const rows = (data || []) as { kind: string; n: number }[];
      const total = (k: string) => rows.filter((r) => r.kind === k).reduce((t, r) => t + Number(r.n), 0);
      setVisits({ store: total("store"), product: total("product") });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);
  if (loading) return <div className="animate-pulse space-y-4"><div className="h-40 bg-black/10 dark:bg-white/10 rounded-[28px]"></div><div className="h-64 bg-black/10 dark:bg-white/10 rounded-[28px]"></div></div>;

  const checklist = [
    { label: "Add your store logo and banner", done: !!(store?.logo_url || store?.banner_url), href: "/dashboard/settings" },
    { label: "Add your first product", done: setup.products > 0, href: "/dashboard/products/new" },
    { label: "Set up a delivery zone", done: setup.zones > 0, href: "/dashboard/settings" },
    { label: "Make your store public", done: !!store?.published, href: "/dashboard/settings" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  const money = (kobo: number) => `\u20a6${(kobo / 100).toLocaleString()}`;
  const series = salesData.map((d: any) => (metric === "revenue" ? d.total_amount : d.orders) || 0);
  const periodRevenue = salesData.reduce((t: number, d: any) => t + (d.total_amount || 0), 0);
  const periodOrders = salesData.reduce((t: number, d: any) => t + (d.orders || 0), 0);
  const maxSold = Math.max(1, ...topProducts.map((p: any) => p.total_sold || 0));
  const urgent = todo.toPack + todo.toShip + todo.disputes;
  const TOOLS: { name: string; href: string; icon: string; note?: string }[] = [
    { name: "Orders", href: "/dashboard/orders", icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", note: urgent ? `${urgent} to handle` : undefined },
    { name: "Products", href: "/dashboard/products", icon: "M4 6h16M4 12h16M4 18h7", note: kpis.low_stock ? `${kpis.low_stock} low` : undefined },
    { name: "Customers", href: "/dashboard/customers", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
    { name: "Reviews", href: "/dashboard/reviews", icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" },
    { name: "Payouts", href: "/dashboard/payouts", icon: "M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z", note: todo.balance ? money(todo.balance) : undefined },
    { name: "Discounts", href: "/dashboard/discounts", icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" },
    { name: "Marketing", href: "/dashboard/ads", icon: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" },
    { name: "Import", href: "/dashboard/import", icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" },
    { name: "Plan", href: "/dashboard/plan", icon: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight leading-tight">Welcome back</h2>
          <p className="text-[13.5px] text-gray-500 truncate">Here is how {store?.name || "your store"} is doing.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href="/dashboard/products/new" className="ui-btn h-10 px-5 text-sm">Add product</Link>
          <button onClick={() => setSharing(true)} className="ui-btn-ghost h-10 px-4 text-sm hidden sm:inline-flex">Share store</button>
        </div>
      </div>

      {(urgent > 0 || todo.balance > 0) && (
        <Panel title="Needs you">
          <div className="ui-scroll-x -mx-1 px-1 pb-1">
            {[
              { n: todo.toPack, label: "Paid orders to pack", href: "/dashboard/orders", hot: todo.toPack > 0 },
              { n: todo.toShip, label: "Packed, ready to ship", href: "/dashboard/orders", hot: todo.toShip > 0 },
              { n: todo.disputes, label: "Refund requests", href: "/dashboard/orders", hot: todo.disputes > 0 },
              { n: money(todo.balance), label: "Available to withdraw", href: "/dashboard/payouts", hot: false },
            ].map((t) => (
              <Link key={t.label} href={t.href} className={`ui-tilecard w-[148px] md:w-auto md:flex-1 active:scale-[0.98] transition-transform ${t.hot ? "on" : ""}`}>
                <p className="text-[24px] leading-none font-extrabold tracking-tight truncate">{t.n}</p>
                <p className="mt-2 text-[12.5px] text-gray-500 leading-snug">{t.label}</p>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      {doneCount < checklist.length && (
        <Panel title="Finish setting up" right={<span className="text-[13px] text-gray-500">{doneCount} of {checklist.length}</span>}>
          <div className="ui-bar mb-3"><i style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
          {checklist.map((c) => (
            <Link key={c.label} href={c.href} className="flex items-center gap-3 py-2.5 text-[15px] active:opacity-60">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] shrink-0 ${c.done ? "bg-emerald-500 text-white" : "border-2 border-gray-300 dark:border-gray-600"}`}>{c.done ? "\u2713" : ""}</span>
              <span className={c.done ? "line-through text-gray-400" : "font-semibold"}>{c.label}</span>
            </Link>
          ))}
        </Panel>
      )}

      <Panel title="Summary" right={
        <div className="ui-seg" role="tablist" aria-label="Period">
          {([7, 30] as const).map((d) => <button key={d} role="tab" aria-selected={range === d} onClick={() => setRange(d)} className={`ui-seg-item !h-8 !px-3 text-[13px] ${range === d ? "on" : "text-gray-600 dark:text-gray-300"}`}>{d} days</button>)}
        </div>}>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Tile label="Revenue" value={`\u20a6${periodRevenue.toLocaleString()}`} sub={`Last ${range} days`} on={metric === "revenue"} onClick={() => setMetric("revenue")} />
          <Tile label="Orders" value={periodOrders} sub={`Last ${range} days`} on={metric === "orders"} onClick={() => setMetric("orders")} />
          <Tile label="Store visits" value={visits.store} sub={`Last ${range} days`} />
          <Tile label="Product views" value={visits.product} sub={`Last ${range} days`} />
          <Tile label="Customers" value={kpis.customers} sub="All time" />
          <Tile label="Average order" value={`\u20a6${aov.toLocaleString()}`} sub="All time" />
        </div>
        <div className="mt-5">
          {salesData.length && series.some((v: number) => v > 0)
            ? <Spark data={series} labels={[salesData[0]?.sale_date || "", salesData[salesData.length - 1]?.sale_date || ""]} height={150} />
            : <p className="py-10 text-center text-sm text-gray-500">No sales in this period yet.</p>}
        </div>
      </Panel>

      {kpis.low_stock > 0 && (
        <Link href="/dashboard/products" className="ui-tilecard on flex items-center gap-3 active:opacity-70">
          <Icon d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" className="w-6 h-6 text-amber-500 shrink-0" />
          <span className="text-[14.5px] font-semibold">{kpis.low_stock} product{kpis.low_stock > 1 ? "s are" : " is"} running low on stock</span>
        </Link>
      )}

      <Panel title="Top selling products">
        {topProducts.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No products sold yet.</p> : topProducts.map((p: any) => <BarRow key={p.product_name} label={p.product_name} value={p.total_sold || 0} max={maxSold} display={`${p.total_sold} sold`} />)}
      </Panel>

      <Panel title="Tools">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {TOOLS.map((t) => (
            <Link key={t.name} href={t.href} className="ui-tilecard flex flex-col justify-between min-h-[96px] active:scale-[0.98] transition-transform">
              <span className="text-[15px] font-bold leading-tight">{t.name}</span>
              <span className="flex items-end justify-between gap-2 mt-3">
                <Icon d={t.icon} className="w-6 h-6 text-[var(--accent)]" />
                {t.note && <span className="text-[12px] font-semibold text-gray-500 truncate">{t.note}</span>}
              </span>
            </Link>
          ))}
        </div>
      </Panel>

      {sharing && store && <ShareModal path={`/store/${store.handle}`} title="Share store" onClose={() => setSharing(false)} />}
    </div>
  );
}

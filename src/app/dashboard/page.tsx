"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

export default function DashboardOverview() {
  const [kpis, setKpis] = useState({ revenue: 0, orders: 0, customers: 0, low_stock: 0 });
  const [salesData, setSalesData] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchAnalytics = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");

      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
      if (!store) {
        router.push("/dashboard/settings");
        return;
      }

      // 1. Fetch KPIs
      const { data: kpiData } = await supabase.rpc("get_seller_kpis", { seller_id: user.id });
      if (kpiData) setKpis(kpiData);

      // 2. Fetch Daily Sales
      const { data: dailySales } = await supabase.rpc("get_daily_sales", { seller_id: user.id });
      if (dailySales) {
        setSalesData(dailySales.map((d: any) => ({ ...d, total_amount: d.total_amount / 100 })));
      }

      // 3. Fetch Top Products
      const { data: topProds } = await supabase.rpc("get_top_products", { seller_id: user.id });
      if (topProds) setTopProducts(topProds);

      setLoading(false);
    };
    fetchAnalytics();
  }, [router, supabase]);

  const aov = kpis.orders > 0 ? (kpis.revenue / kpis.orders) / 100 : 0;

  if (loading) return <div className="animate-pulse space-y-4"><div className="h-24 bg-gray-200 dark:bg-gray-800 rounded-2xl w-full"></div></div>;

  return (
    <div className="space-y-4 md:space-y-6">
      
      {/* KPI Cards - Tight Grid for Mobile */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white dark:bg-[#16181C] p-3 md:p-5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Revenue</h3>
          <p className="text-lg md:text-2xl font-black truncate">₦{(kpis.revenue / 100).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-[#16181C] p-3 md:p-5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Orders</h3>
          <p className="text-lg md:text-2xl font-black">{kpis.orders}</p>
        </div>
        <div className="bg-white dark:bg-[#16181C] p-3 md:p-5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-[10px] md:text-xs text-gray-500 uppercase tracking-wider font-bold mb-1">Customers</h3>
          <p className="text-lg md:text-2xl font-black">{kpis.customers}</p>
        </div>
        <div className="bg-white dark:bg-[#16181C] p-3 md:p-5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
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
        <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="font-bold text-sm md:text-base mb-4 text-gray-900 dark:text-white">Revenue Trend (7 Days)</h3>
          <div className="h-56 md:h-72 w-full">
            {salesData.length === 0 ? (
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
        <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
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
    </div>
  );
}
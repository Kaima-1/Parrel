"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardOverview() {
  const [stats, setStats] = useState({ products: 0, orders: 0, revenue: 0 });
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

      const { count: productCount } = await supabase.from("products").select("*", { count: 'exact', head: true }).eq("store_id", store.id);
      const { data: revenueData } = await supabase.rpc("get_seller_revenue", { seller_id: user.id });
      const { data: orderItems } = await supabase.from("order_items").select("order_id, products!inner(store_id)").eq("products.store_id", store.id);
      const uniqueOrders = new Set(orderItems?.map(item => item.order_id)).size;

      setStats({
        products: productCount || 0,
        orders: uniqueOrders,
        revenue: revenueData || 0
      });
      setLoading(false);
    };
    fetchAnalytics();
  }, [router, supabase]);

  if (loading) return <div className="animate-pulse flex space-x-4"><div className="h-20 bg-gray-200 dark:bg-gray-800 rounded w-full"></div></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-gray-500 dark:text-gray-400 font-medium mb-2 text-sm uppercase tracking-wider">Total Revenue</h3>
          <p className="text-3xl font-black">₦{(stats.revenue / 100).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-gray-500 dark:text-gray-400 font-medium mb-2 text-sm uppercase tracking-wider">Total Orders</h3>
          <p className="text-3xl font-black">{stats.orders}</p>
        </div>
        <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
          <h3 className="text-gray-500 dark:text-gray-400 font-medium mb-2 text-sm uppercase tracking-wider">Active Products</h3>
          <p className="text-3xl font-black">{stats.products}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
        <h2 className="text-lg font-bold mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard/products/new" className="bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">
            Add New Product
          </Link>
          <Link href="/dashboard/settings" className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
            Customize Store
          </Link>
        </div>
      </div>
    </div>
  );
}
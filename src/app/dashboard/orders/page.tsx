"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function DashboardOrders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const router = useRouter();
  const supabase = createClient();

  const fetchOrders = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!store) return;

    const { data } = await supabase
      .from("orders")
      .select(`
        *,
        profiles:buyer_id ( display_name, phone ),
        order_items!inner ( quantity, unit_price, products!inner ( title, store_id ) )
      `)
      .eq("order_items.products.store_id", store.id)
      .order("created_at", { ascending: false });

    if (data) {
      const uniqueOrders = Array.from(new Map(data.map(o => [o.id, o])).values());
      setOrders(uniqueOrders);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
  }, [router, supabase]);

  const updateStatus = async (orderId: string, newStatus: string) => {
    const { error } = await supabase.from("orders").update({ shipping_status: newStatus }).eq("id", orderId);
    if (!error) fetchOrders();
  };

  if (loading) return <div className="p-8 text-center text-gray-500 dark:text-gray-400">Loading orders...</div>;

  const filteredOrders = orders.filter(o => filter === "All" ? true : o.shipping_status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold">Orders</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage incoming orders and fulfillment.</p>
        </div>
        <select 
          value={filter} 
          onChange={(e) => setFilter(e.target.value)}
          className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl px-4 py-2 outline-none w-full md:w-auto"
        >
          <option value="All">All Orders</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
        </select>
      </div>

      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white dark:bg-[#16181C] p-12 text-center rounded-2xl border border-gray-200 dark:border-gray-800">
            <p className="text-gray-500 dark:text-gray-400">No orders found.</p>
          </div>
        ) : (
          filteredOrders.map((order) => (
            <div key={order.id} className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden transition-colors">
              
              <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gray-50 dark:bg-black/30">
                <div>
                  <p className="font-mono text-xs text-gray-500 dark:text-gray-400 mb-1">Order #{order.reference || order.id.split('-')[0].toUpperCase()}</p>
                  <p className="text-sm font-medium">{new Date(order.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                  <span className={`px-3 py-1 rounded-full text-[10px] md:text-xs font-bold uppercase tracking-wider ${
                    order.shipping_status === 'delivered' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                    order.shipping_status === 'shipped' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                    'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                  }`}>
                    {order.shipping_status || "pending"}
                  </span>
                  <select 
                    value={order.shipping_status || "pending"}
                    onChange={(e) => updateStatus(order.id, e.target.value)}
                    className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white rounded-lg px-3 py-1.5 text-sm outline-none cursor-pointer"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-3">
                  <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Items</h4>
                  {order.order_items.map((item: any, i: number) => (
                    <div key={i} className="flex justify-between items-center text-sm">
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{item.products?.title}</p>
                        <p className="text-gray-500 dark:text-gray-400">Qty: {item.quantity}</p>
                      </div>
                      <p className="font-medium text-gray-900 dark:text-white">₦{((item.unit_price * item.quantity) / 100).toFixed(2)}</p>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-between items-center font-bold text-gray-900 dark:text-white">
                    <span>Total</span>
                    <span>₦{(order.total / 100).toFixed(2)}</span>
                  </div>
                </div>

                <div className="bg-gray-50 dark:bg-black/30 p-4 rounded-xl">
                  <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Delivery Info</h4>
                  <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">{order.profiles?.display_name || "Customer"}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">{order.profiles?.phone || order.phone || "No phone"}</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-[#16181C] p-3 rounded-lg border border-gray-100 dark:border-gray-800">
                    {order.shipping_address || "No address"}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function DashboardCustomers() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchCustomers = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");

      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
      if (!store) return;

      const { data } = await supabase
        .from("orders")
        .select(`
          buyer_id, total,
          profiles:buyer_id ( display_name, phone, username ),
          order_items!inner ( products!inner ( store_id ) )
        `)
        .eq("order_items.products.store_id", store.id)
        .eq("status", "paid");

      if (data) {
        const customerMap = new Map();
        data.forEach(order => {
          const buyer = order.profiles;
          if (!buyer) return;
          
          if (customerMap.has(order.buyer_id)) {
            const existing = customerMap.get(order.buyer_id);
            existing.totalSpent += order.total;
            existing.orderCount += 1;
          } else {
            customerMap.set(order.buyer_id, {
              id: order.buyer_id,
              name: buyer.display_name || buyer.username || "Unknown",
              username: buyer.username,
              phone: buyer.phone || "No phone",
              totalSpent: order.total,
              orderCount: 1
            });
          }
        });
        setCustomers(Array.from(customerMap.values()).sort((a, b) => b.totalSpent - a.totalSpent));
      }
      setLoading(false);
    };
    fetchCustomers();
  }, [router, supabase]);

  if (loading) return <div className="p-8 text-center text-gray-500 dark:text-gray-400">Loading customers...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Customers</h2>
        <span className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-3 py-1 rounded-full text-sm font-bold">
          {customers.length} Total
        </span>
      </div>

      <div className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
        {customers.length === 0 ? (
          <div className="p-12 text-center text-gray-500 dark:text-gray-400">No customers yet.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {customers.map((customer) => (
              <div key={customer.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center font-bold text-gray-500 dark:text-gray-300 uppercase shrink-0">
                    {customer.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{customer.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">@{customer.username}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 md:gap-8 text-sm bg-gray-50 dark:bg-black/30 p-3 rounded-lg md:bg-transparent md:p-0 md:text-right">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Phone</p>
                    <p className="font-medium text-gray-900 dark:text-white">{customer.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Orders</p>
                    <p className="font-medium text-gray-900 dark:text-white">{customer.orderCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Spent</p>
                    <p className="font-bold text-green-600 dark:text-green-400">₦{(customer.totalSpent / 100).toLocaleString()}</p>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
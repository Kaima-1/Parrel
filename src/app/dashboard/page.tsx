"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Dashboard() {
  const [store, setStore] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchStore = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const { data } = await supabase
        .from("stores")
        .select("*")
        .eq("owner_id", user.id)
        .single();

      if (data) {
        setStore(data);
      }
      setLoading(false);
    };
    fetchStore();
  }, [router, supabase]);

  useEffect(() => {
    if (!store) return;
    
    const fetchOrders = async () => {
      setOrdersLoading(true);
      try {
        // Using the simplified query as requested
        const { data, error } = await supabase
          .from("orders")
          .select("*, order_items(*, products(*))")
          .order("created_at", { ascending: false });
          
        if (error) {
          console.error("Supabase error fetching orders:", error);
        }
        
        setOrders(data || []);
      } catch (error) {
        console.error("Error fetching orders:", error);
      } finally {
        setOrdersLoading(false);
      }
    };
    
    fetchOrders();
  }, [store]);

  const updateOrderStatus = async (orderId: string, status: string) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status })
        .eq("id", orderId);
        
      if (error) {
        console.error("Supabase error updating order status:", error);
        throw error;
      }
      
      // Update the local state
      setOrders(orders.map(order => 
        order.id === orderId ? { ...order, status } : order
      ));
    } catch (error) {
      console.error("Error updating order status:", error);
      alert("Failed to update order status");
    }
  };

  if (loading) return <div className="p-8 text-center">Loading dashboard...</div>;

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4">
        <h1 className="text-2xl font-bold mb-4">You don't have a store yet</h1>
        <button onClick={() => router.push("/store/create")} className="bg-blue-600 text-white px-4 py-2 rounded-md">
          Open a Store
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      <aside className="hidden md:flex flex-col w-64 border-r border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold mb-8">{store.name}</h1>
        <nav className="flex flex-col gap-4 flex-1">
          <a href="#" className="font-medium bg-gray-900 text-white px-4 py-2 rounded-md">Dashboard</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Products</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Orders</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Settings</a>
        </nav>
        <button onClick={() => router.push("/")} className="text-left text-sm font-medium text-gray-600 hover:text-gray-900 mt-auto">
          ← Back to Home
        </button>
      </aside>

      <main className="flex-1 p-8">
        <h2 className="text-2xl font-bold mb-4">Welcome to {store.name}</h2>
        <p className="text-gray-500 mb-8">Store handle: @{store.handle}</p>
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-6">
          <h3 className="font-bold mb-2">Quick Actions</h3>
          <p className="text-sm text-gray-500 mb-4">Add your first product to start selling or view your public store.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/products/new" className="inline-block bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700">
              Add Product
            </Link>
            <Link href={`/store/${store.handle}`} className="inline-block bg-gray-100 text-gray-800 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-200">
              View Public Storefront →
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold mb-4">Recent Orders</h3>
          
          {ordersLoading ? (
            <div className="text-center py-8 text-gray-500">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No orders yet</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{order.reference}</div>
                        <div className="text-sm text-gray-500">{order.order_items?.length || 0} items</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(order.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                          ${order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : ''}
                          ${order.status === 'shipped' ? 'bg-blue-100 text-blue-800' : ''}
                          ${order.status === 'delivered' ? 'bg-green-100 text-green-800' : ''}
                          ${order.status === 'cancelled' ? 'bg-red-100 text-red-800' : ''}
                        `}>
                          {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        ₦{(order.total / 100).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {order.status === 'pending' && (
                          <button 
                            onClick={() => updateOrderStatus(order.id, 'shipped')}
                            className="text-blue-600 hover:text-blue-900 mr-3"
                          >
                            Mark as Shipped
                          </button>
                        )}
                        {order.status === 'shipped' && (
                          <button 
                            onClick={() => updateOrderStatus(order.id, 'delivered')}
                            className="text-green-600 hover:text-green-900"
                          >
                            Mark as Delivered
                          </button>
                        )}
                        {order.status !== 'delivered' && order.status !== 'cancelled' && (
                          <button 
                            onClick={() => updateOrderStatus(order.id, 'cancelled')}
                            className="text-red-600 hover:text-red-900 ml-3"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
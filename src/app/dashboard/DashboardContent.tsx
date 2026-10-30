"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";

export default function DashboardContent() {
  const [store, setStore] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const fetchDashboardData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    const { data: storeData } = await supabase.from("stores").select("*").eq("owner_id", user.id).single();
    if (storeData) {
      setStore(storeData);
      const { data: productData } = await supabase.from("products").select("*").eq("store_id", storeData.id).order("created_at", { ascending: false });
      if (productData) setProducts(productData);
    }

    const { data: subData } = await supabase.from("user_subscriptions").select(`*, plans(*)`).eq("user_id", user.id).single();
    if (subData) setSubscription(subData.plans);
    else setSubscription({ name: "Free" });

    setLoading(false);
  };

  useEffect(() => {
    fetchDashboardData();
  }, [router, supabase]);

  const togglePublish = async (product: any) => {
    await supabase.from("products").update({ published: !product.published }).eq("id", product.id);
    fetchDashboardData();
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product? This action cannot be undone.")) return;
    await supabase.from("products").delete().eq("id", id);
    fetchDashboardData();
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading dashboard...</div>;

  if (!store) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          <h1 className="text-2xl font-bold mb-4">You don't have a store yet</h1>
          <button onClick={() => router.push("/store/create")} className="bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-blue-700">
            Open a Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 w-full pb-28 md:pb-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black mb-1">Welcome to {store.name}</h1>
            <p className="text-gray-500 dark:text-gray-400">Store handle: @{store.handle}</p>
          </div>
          <div className="flex items-center gap-3 bg-white dark:bg-[#16181C] p-2 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm w-full md:w-auto justify-between">
            <div className="px-4 py-1">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1">Current Plan</p>
              <p className="font-bold text-blue-600 dark:text-blue-400 text-sm">{subscription?.name || "Free"}</p>
            </div>
            <Link href="/pricing" className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">
              Manage Plan
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-gray-500 font-medium mb-1 text-xs md:text-base">Total Products</h3>
            <p className="text-2xl md:text-3xl font-bold">{products.length}</p>
          </div>
          <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="text-gray-500 font-medium mb-1 text-xs md:text-base">Total Orders</h3>
            <p className="text-2xl md:text-3xl font-bold">0</p>
          </div>
          <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 col-span-2 md:col-span-1">
            <h3 className="text-gray-500 font-medium mb-1 text-xs md:text-base">Revenue</h3>
            <p className="text-2xl md:text-3xl font-bold">₦0.00</p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-3">
          <h2 className="text-xl font-bold">Products</h2>
          <div className="flex gap-2 w-full md:w-auto">
            <Link href="/dashboard/import" className="flex-1 md:flex-none text-center bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              Import CSV
            </Link>
            <Link href="/dashboard/products/new" className="flex-1 md:flex-none text-center bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors">
              Add Product
            </Link>
          </div>
        </div>
        
        {/* Desktop Table */}
        <div className="hidden md:block bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
          {products.length === 0 ? (
            <div className="p-12 text-center text-gray-500">No products yet. Click "Add Product" or "Import CSV" to get started.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 text-xs text-gray-500 uppercase tracking-wider">
                  <th className="p-4 font-medium">Title</th>
                  <th className="p-4 font-medium">Price</th>
                  <th className="p-4 font-medium">Stock</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="p-4 font-medium">{product.title}</td>
                    <td className="p-4 text-gray-600 dark:text-gray-400">₦{(product.price / 100).toFixed(2)}</td>
                    <td className="p-4 text-gray-600 dark:text-gray-400">{product.stock}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${product.published ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                        {product.published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button onClick={() => togglePublish(product)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${product.published ? 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700' : 'border-transparent bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800'}`}>
                        {product.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button onClick={() => deleteProduct(product.id)} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden space-y-4">
          {products.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-[#16181C] rounded-2xl border border-gray-200 dark:border-gray-800 text-gray-500">No products yet.</div>
          ) : (
            products.map((product) => (
              <div key={product.id} className="bg-white dark:bg-[#16181C] p-4 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-white">{product.title}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">₦{(product.price / 100).toFixed(2)} • {product.stock} in stock</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${product.published ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                    {product.published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <div className="flex gap-2 mt-1">
                  <button onClick={() => togglePublish(product)} className={`flex-1 text-xs font-bold py-2 rounded-lg border transition-colors ${product.published ? 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300' : 'border-transparent bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'}`}>
                    {product.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button onClick={() => deleteProduct(product.id)} className="flex-1 text-xs font-bold py-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400">
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
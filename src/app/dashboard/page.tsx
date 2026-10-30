"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Dashboard() {
  const [store, setStore] = useState<any>(null);
  const [loading, setLoading] = useState(true);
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
          &larr; Back to Home
        </button>
      </aside>

      <main className="flex-1 p-8">
        <h2 className="text-2xl font-bold mb-4">Welcome to {store.name}</h2>
        <p className="text-gray-500 mb-8">Store handle: @{store.handle}</p>
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold mb-2">Quick Actions</h3>
          <p className="text-sm text-gray-500 mb-4">Add your first product to start selling or view your public store.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/products/new" className="inline-block bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700">
              Add Product
            </Link>
            <Link href={`/store/${store.handle}`} className="inline-block bg-gray-100 text-gray-800 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-200">
              View Public Storefront &rarr;
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

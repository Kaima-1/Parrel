"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardProducts() {
  const [products, setProducts] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const fetchProducts = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!store) return;

    const { data } = await supabase.from("products").select("*").eq("store_id", store.id).order("created_at", { ascending: false });
    if (data) {
      setProducts(data);
      setFiltered(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchProducts();
  }, [router, supabase]);

  useEffect(() => {
    let result = products;
    if (search) {
      result = result.filter(p => p.title.toLowerCase().includes(search.toLowerCase()));
    }
    if (filter !== "All") {
      const isPub = filter === "Published";
      result = result.filter(p => p.published === isPub);
    }
    setFiltered(result);
  }, [search, filter, products]);

  const togglePublish = async (product: any) => {
    await supabase.from("products").update({ published: !product.published }).eq("id", product.id);
    fetchProducts();
  };

  const updateStock = async (id: string, newStock: number) => {
    if (newStock < 0) return;
    await supabase.from("products").update({ stock: newStock }).eq("id", id);
    fetchProducts();
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading products...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-xl font-bold">Products</h2>
        <Link href="/dashboard/products/new" className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors w-full md:w-auto text-center">
          Add Product
        </Link>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <input 
          type="text" 
          placeholder="Search products..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
        <select 
          value={filter} 
          onChange={(e) => setFilter(e.target.value)}
          className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-2.5 text-sm outline-none md:w-48"
        >
          <option value="All">All Status</option>
          <option value="Published">Published</option>
          <option value="Draft">Draft</option>
        </select>
      </div>

      <div className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No products found.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {filtered.map((product) => (
              <div key={product.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                
                {/* Product Info */}
                <div className="flex-1">
                  <h3 className="font-bold text-gray-900 dark:text-white">{product.title}</h3>
                  <p className="text-sm text-gray-500">₦{(product.price / 100).toFixed(2)}</p>
                </div>

                {/* Mobile-Optimized Controls */}
                <div className="flex flex-wrap items-center gap-3 md:gap-4 mt-2 md:mt-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Stock:</span>
                    <input 
                      type="number" 
                      value={product.stock} 
                      onChange={(e) => updateStock(product.id, parseInt(e.target.value))}
                      className="w-16 bg-gray-50 dark:bg-black border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-sm text-center outline-none"
                    />
                  </div>
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${product.published ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                    {product.published ? 'Published' : 'Draft'}
                  </span>
                  <button onClick={() => togglePublish(product)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${product.published ? 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300' : 'border-transparent bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'}`}>
                    {product.published ? 'Unpublish' : 'Publish'}
                  </button>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
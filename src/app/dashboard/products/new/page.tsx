"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewProduct() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [variants, setVariants] = useState<{name: string, price: string, stock: string}[]>([]);
  
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [storeId, setStoreId] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchStore = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      const { data } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
      if (data) setStoreId(data.id);
      else router.push("/dashboard/settings"); 
    };
    fetchStore();
  }, [router, supabase]);

  const addVariant = () => setVariants([...variants, { name: "", price: "", stock: "" }]);
  const updateVariant = (index: number, field: string, value: string) => {
    const newVariants = [...variants];
    newVariants[index] = { ...newVariants[index], [field]: value };
    setVariants(newVariants);
  };
  const removeVariant = (index: number) => setVariants(variants.filter((_, i) => i !== index));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const priceInKobo = Math.round(parseFloat(price) * 100);
    const baseStock = variants.length > 0 ? 0 : parseInt(stock);

    const { data: productData, error: productError } = await supabase.from("products").insert({
      store_id: storeId, title, description, price: priceInKobo, stock: baseStock, published: true, 
    }).select().single();

    if (productError || !productData) {
      setMessage(`Error: ${productError?.message}`);
      setLoading(false);
      return;
    }

    if (variants.length > 0) {
      const variantInserts = variants.map(v => ({
        product_id: productData.id, name: v.name,
        price: v.price ? Math.round(parseFloat(v.price) * 100) : null, stock: parseInt(v.stock) || 0
      }));
      await supabase.from("product_variants").insert(variantInserts);
    }

    router.push("/dashboard/products");
  };

  return (
    <div className="max-w-3xl mx-auto w-full pb-24 md:pb-8">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 bg-white dark:bg-[#16181C] rounded-full border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </button>
        <h1 className="text-2xl font-bold">Add Product</h1>
      </div>

      {/* HCI Contextual Help Banner */}
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl mb-6 flex items-start gap-3 border border-blue-100 dark:border-blue-900/30">
        <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <div>
          <p className="text-sm font-medium text-blue-800 dark:text-blue-300">Adding a large catalog?</p>
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">Instead of typing each product manually, <Link href="/dashboard/import" className="font-bold underline">import your CSV file here</Link> to bring in your entire inventory at once.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#16181C] p-6 md:p-8 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Product Title</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. Vintage Denim Jacket" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={3} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Describe the item..." />
        </div>
        
        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Base Price (₦)</label>
            <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00" />
          </div>
          {variants.length === 0 && (
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Base Stock</label>
              <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} required={variants.length === 0} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="1" />
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 pt-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-bold">Product Variations</h3>
              <p className="text-xs text-gray-500">Add sizes, colors, etc. (Optional)</p>
            </div>
            <button type="button" onClick={addVariant} className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
              + Add Variant
            </button>
          </div>
          {variants.map((variant, index) => (
            <div key={index} className="flex flex-col md:flex-row gap-3 mb-3 items-end bg-gray-50 dark:bg-black/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
              <div className="flex-1 w-full">
                <label className="block text-xs text-gray-500 mb-1">Name (e.g. Red / XL)</label>
                <input type="text" value={variant.name} onChange={e => updateVariant(index, "name", e.target.value)} required className="w-full bg-white dark:bg-[#16181C] border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm outline-none" />
              </div>
              <div className="w-full md:w-32">
                <label className="block text-xs text-gray-500 mb-1">Price (₦)</label>
                <input type="number" value={variant.price} onChange={e => updateVariant(index, "price", e.target.value)} placeholder="Base" className="w-full bg-white dark:bg-[#16181C] border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm outline-none" />
              </div>
              <div className="w-full md:w-24">
                <label className="block text-xs text-gray-500 mb-1">Stock</label>
                <input type="number" value={variant.stock} onChange={e => updateVariant(index, "stock", e.target.value)} required className="w-full bg-white dark:bg-[#16181C] border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm outline-none" />
              </div>
              <button type="button" onClick={() => removeVariant(index)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg mb-0.5">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            </div>
          ))}
        </div>

        <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors disabled:opacity-50">
          {loading ? "Saving..." : "Publish Product"}
        </button>
        {message && <p className="text-red-500 text-center text-sm">{message}</p>}
      </form>
    </div>
  );
}
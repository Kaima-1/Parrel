"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadMedia } from "@/lib/social";
import { productImages } from "@/lib/format";

interface VariantRow { id?: string; name: string; price: string; stock: string }

const input = "w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none text-sm";
const label = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";
const card = "bg-white dark:bg-[#16181C] p-5 md:p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-4";
const MAX_IMAGES = 6;

// One form for adding and editing a product
export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState("");
  const [published, setPublished] = useState(true);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(!!productId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      setUserId(user.id);
      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
      if (!store) return router.push("/store/create");
      setStoreId(store.id);

      if (productId) {
        const { data: p } = await supabase.from("products").select("*, product_variants (*)").eq("id", productId).eq("store_id", store.id).maybeSingle();
        if (!p) return router.push("/dashboard/products");
        setTitle(p.title || "");
        setDescription(p.description || "");
        setPrice(String((p.price || 0) / 100));
        setComparePrice(p.compare_at_price ? String(p.compare_at_price / 100) : "");
        setSku(p.sku || "");
        setStock(String(p.stock ?? ""));
        setPublished(!!p.published);
        setImages(productImages(p));
        setVariants((p.product_variants || []).map((v: any) => ({ id: v.id, name: v.name, price: v.price ? String(v.price / 100) : "", stock: String(v.stock ?? 0) })));
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const previews = newFiles.map((f) => URL.createObjectURL(f));
  const totalImages = images.length + newFiles.length;

  const addFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    setNewFiles((prev) => [...prev, ...picked].slice(0, MAX_IMAGES - images.length));
  };
  const makeCover = (i: number) => setImages((prev) => [prev[i], ...prev.filter((_, idx) => idx !== i)]);

  const updateVariant = (i: number, field: keyof VariantRow, value: string) =>
    setVariants((prev) => prev.map((v, idx) => (idx === i ? { ...v, [field]: value } : v)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !userId) return;
    setSaving(true);
    setError("");
    try {
      const uploaded: string[] = [];
      for (const file of newFiles) uploaded.push(await uploadMedia(supabase, userId, file, "product"));
      const allImages = [...images, ...uploaded];

      const payload = {
        store_id: storeId,
        title: title.trim(),
        description: description.trim(),
        price: Math.round(parseFloat(price) * 100),
        compare_at_price: comparePrice ? Math.round(parseFloat(comparePrice) * 100) : null,
        sku: sku.trim() || null,
        stock: variants.length > 0 ? 0 : parseInt(stock) || 0,
        published,
        image_urls: allImages,
      };

      let id = productId;
      if (productId) {
        const { error: upErr } = await supabase.from("products").update(payload).eq("id", productId);
        if (upErr) throw upErr;
        await supabase.from("product_variants").delete().eq("product_id", productId);
      } else {
        const { data, error: insErr } = await supabase.from("products").insert(payload).select("id").single();
        if (insErr) throw insErr;
        id = data.id;
      }

      if (variants.length > 0 && id) {
        const { error: vErr } = await supabase.from("product_variants").insert(
          variants.filter((v) => v.name.trim()).map((v) => ({
            product_id: id, name: v.name.trim(), price: v.price ? Math.round(parseFloat(v.price) * 100) : null, stock: parseInt(v.stock) || 0,
          }))
        );
        if (vErr) throw vErr;
      }
      router.push("/dashboard/products");
    } catch (err: any) {
      console.error(err);
      setError(err?.message?.includes("image_urls") ? "Run the latest SQL (067) first, then try again." : err?.message || "Could not save the product.");
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading product...</div>;

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5 pb-24 md:pb-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{productId ? "Edit product" : "Add product"}</h2>
        <Link href="/dashboard/products" className="text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white">Cancel</Link>
      </div>

      <div className={card}>
        <div><label className={label}>Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} required className={input} placeholder="Short sleeve ankara shirt" /></div>
        <div><label className={label}>Description</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className={`${input} resize-none`} placeholder="Describe the fabric, fit and care instructions" /></div>
      </div>

      <div className={card}>
        <div className="flex items-center justify-between"><h3 className="font-bold">Photos</h3><span className="text-xs text-gray-500">{totalImages}/{MAX_IMAGES}</span></div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {images.map((src, i) => (
            <div key={src} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 dark:border-gray-800 group">
              <img src={src} alt="" className="w-full h-full object-cover" />
              {i === 0 && <span className="absolute left-1.5 top-1.5 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-bold">COVER</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-between p-1 bg-gradient-to-t from-black/70 to-transparent opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                {i !== 0 ? <button type="button" onClick={() => makeCover(i)} className="text-[10px] font-semibold text-white px-1">Make cover</button> : <span />}
                <button type="button" onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))} className="text-[10px] font-semibold text-red-300 px-1">Remove</button>
              </div>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className="relative aspect-square rounded-xl overflow-hidden border border-blue-300 dark:border-blue-800">
              <img src={src} alt="" className="w-full h-full object-cover" />
              <button type="button" onClick={() => setNewFiles((prev) => prev.filter((_, idx) => idx !== i))} className="absolute right-1 top-1 w-6 h-6 rounded-full bg-black/70 text-white text-xs">x</button>
            </div>
          ))}
          {totalImages < MAX_IMAGES && (
            <label className="aspect-square rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center text-gray-500 hover:border-blue-500 hover:text-blue-500 cursor-pointer transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              <span className="text-xs font-semibold mt-1">Add photo</span>
              <input type="file" accept="image/*" multiple onChange={addFiles} className="hidden" />
            </label>
          )}
        </div>
      </div>

      <div className={card}>
        <h3 className="font-bold">Pricing</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={label}>Price (₦)</label><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required className={input} /></div>
          <div><label className={label}>Compare at price (₦)</label><input type="number" min="0" step="0.01" value={comparePrice} onChange={(e) => setComparePrice(e.target.value)} className={input} placeholder="Shows as a sale when higher" /></div>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-bold">Inventory</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={label}>SKU (optional)</label><input value={sku} onChange={(e) => setSku(e.target.value)} className={input} /></div>
          {variants.length === 0 && <div><label className={label}>Stock</label><input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} required className={input} /></div>}
        </div>

        <div className="pt-2">
          <div className="flex items-center justify-between mb-2">
            <div><h4 className="text-sm font-semibold">Variants</h4><p className="text-xs text-gray-500">Sizes, colors or any option. Each tracks its own stock.</p></div>
            <button type="button" onClick={() => setVariants((v) => [...v, { name: "", price: "", stock: "" }])} className="text-sm font-semibold text-blue-600 dark:text-blue-400">Add variant</button>
          </div>
          {variants.map((v, i) => (
            <div key={i} className="grid grid-cols-[1fr_5.5rem_4.5rem_auto] gap-2 mb-2 items-center">
              <input value={v.name} onChange={(e) => updateVariant(i, "name", e.target.value)} placeholder="Name (e.g. Large)" className={input} />
              <input type="number" value={v.price} onChange={(e) => updateVariant(i, "price", e.target.value)} placeholder="Price" className={input} />
              <input type="number" value={v.stock} onChange={(e) => updateVariant(i, "stock", e.target.value)} placeholder="Stock" className={input} />
              <button type="button" onClick={() => setVariants((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove variant" className="text-red-500 px-2">x</button>
            </div>
          ))}
        </div>
      </div>

      <div className={`${card} flex items-center justify-between`}>
        <div><h3 className="font-bold">Visibility</h3><p className="text-sm text-gray-500">{published ? "Published: customers can find and buy this." : "Draft: only you can see this."}</p></div>
        <button type="button" onClick={() => setPublished((p) => !p)} aria-label="Toggle published" className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors ${published ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}>
          <span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${published ? "translate-x-5" : ""}`} />
        </button>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
      <button type="submit" disabled={saving} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-semibold hover:opacity-85 disabled:opacity-50">
        {saving ? "Saving..." : productId ? "Save changes" : "Add product"}
      </button>
    </form>
  );
}

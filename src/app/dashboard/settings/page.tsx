"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { uploadMedia } from "@/lib/social";

export default function StoreSettings() {
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [storeId, setStoreId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [published, setPublished] = useState(true);
  const [uploading, setUploading] = useState<"" | "logo" | "banner">("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Delivery Zones State
  const [zones, setZones] = useState<any[]>([]);
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneFee, setNewZoneFee] = useState("");

  const router = useRouter();
  const supabase = createClient();

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");

    setUserId(user.id);
    const { data } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
    if (data) {
      setLogoUrl(data.logo_url || "");
      setBannerUrl(data.banner_url || "");
      setPublished(data.published !== false);
      setStoreId(data.id);
      setName(data.name);
      setHandle(data.handle);
      setDescription(data.description || "");

      const { data: zonesData } = await supabase.from("delivery_zones").select("*").eq("store_id", data.id);
      if (zonesData) setZones(zonesData);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [router, supabase]);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (storeId) {
      const { error } = await supabase.from("stores").update({
        name, handle: handle.toLowerCase().replace(/\s+/g, ''), description,
        logo_url: logoUrl || null, banner_url: bannerUrl || null, published,
      }).eq("id", storeId);
      if (error) { setSaving(false); setMessage(error.code === "23505" ? "That handle is already taken." : "Could not save. Run the latest SQL (067) first, then try again."); return; }
    } else {
      await supabase.from("stores").insert({
        owner_id: user?.id, name, handle: handle.toLowerCase().replace(/\s+/g, ''), description, published: true
      });
    }
    setSaving(false);
    setMessage("Store settings saved");
  };

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>, kind: "logo" | "banner") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setUploading(kind);
    try {
      const url = await uploadMedia(supabase, userId, file, `store-${kind}`);
      if (kind === "logo") setLogoUrl(url); else setBannerUrl(url);
    } catch (err) {
      console.error(err);
      setMessage("Could not upload that image.");
    } finally {
      setUploading("");
    }
  };

  const addZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName || !newZoneFee) return;
    
    await supabase.from("delivery_zones").insert({
      store_id: storeId,
      name: newZoneName,
      fee: Math.round(parseFloat(newZoneFee) * 100)
    });
    
    setNewZoneName("");
    setNewZoneFee("");
    fetchData();
  };

  const deleteZone = async (id: string) => {
    await supabase.from("delivery_zones").delete().eq("id", id);
    fetchData();
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading settings...</div>;

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h2 className="text-xl font-bold mb-6">{storeId ? "Store Settings" : "Create Your Store"}</h2>
        <form onSubmit={handleSaveStore} className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="relative">
            <div className="h-32 bg-gradient-to-r from-gray-800 to-gray-900 overflow-hidden">{bannerUrl && <img src={bannerUrl} alt="" className="w-full h-full object-cover" />}</div>
            <label className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-semibold cursor-pointer hover:bg-black/70">
              {uploading === "banner" ? "Uploading..." : "Change banner"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e, "banner")} />
            </label>
            <div className="absolute -bottom-9 left-6">
              <div className="w-20 h-20 rounded-2xl border-4 border-white dark:border-[#16181C] bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center text-2xl font-bold text-gray-400">
                {logoUrl ? <img src={logoUrl} alt="" className="w-full h-full object-cover" /> : name.charAt(0) || "S"}
              </div>
              <label className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold cursor-pointer hover:bg-blue-700">
                {uploading === "logo" ? "..." : "Logo"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e, "logo")} />
              </label>
            </div>
          </div>
          <div className="p-6 pt-14 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Name</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Handle</label>
            <input type="text" value={handle} onChange={e => setHandle(e.target.value.toLowerCase().replace(/\s+/g, ''))} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
          </div>
          {storeId && (
            <div className="flex items-center justify-between py-2">
              <div><p className="text-sm font-semibold">Store visibility</p><p className="text-xs text-gray-500">{published ? "Public: customers can find your store." : "Hidden: only you can see your store."}</p></div>
              <button type="button" onClick={() => setPublished((v) => !v)} aria-label="Toggle store visibility" className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors ${published ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${published ? "translate-x-5" : ""}`} /></button>
            </div>
          )}
          {message && <p className="text-sm font-medium text-blue-600 dark:text-blue-400">{message}</p>}
          <button type="submit" disabled={saving} className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-xl font-semibold hover:opacity-85 disabled:opacity-50">
            {saving ? "Saving..." : "Save Settings"}
          </button>
          </div>
        </form>
      </div>

      {storeId && (
        <div className="max-w-2xl">
          <h2 className="text-xl font-bold mb-4">Delivery Zones</h2>
          <p className="text-sm text-gray-500 mb-4">Add shipping locations and fees for your customers.</p>
          
          <div className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 space-y-4 mb-4">
            {zones.map(zone => (
              <div key={zone.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-black/50 rounded-xl border border-gray-100 dark:border-gray-800">
                <div>
                  <p className="font-bold">{zone.name}</p>
                  <p className="text-sm text-gray-500">₦{(zone.fee / 100).toFixed(2)}</p>
                </div>
                <button onClick={() => deleteZone(zone.id)} className="text-red-500 text-sm hover:underline">Remove</button>
              </div>
            ))}

            <form onSubmit={addZone} className="flex flex-col md:flex-row gap-3 pt-2">
              <input type="text" placeholder="Zone Name (e.g. Lagos)" value={newZoneName} onChange={e => setNewZoneName(e.target.value)} required className="flex-1 bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2 text-sm outline-none" />
              <input type="number" placeholder="Fee (₦)" value={newZoneFee} onChange={e => setNewZoneFee(e.target.value)} required className="w-full md:w-32 bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2 text-sm outline-none" />
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700">Add</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
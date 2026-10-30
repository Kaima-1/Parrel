"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function StoreSettings() {
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchStore = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");

      const { data } = await supabase.from("stores").select("*").eq("owner_id", user.id).single();
      if (data) {
        setStoreId(data.id);
        setName(data.name);
        setHandle(data.handle);
        setDescription(data.description || "");
      }
      setLoading(false);
    };
    fetchStore();
  }, [router, supabase]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (storeId) {
      await supabase.from("stores").update({
        name, handle: handle.toLowerCase().replace(/\s+/g, ''), description
      }).eq("id", storeId);
    } else {
      await supabase.from("stores").insert({
        owner_id: user?.id, name, handle: handle.toLowerCase().replace(/\s+/g, ''), description, published: true
      });
    }
    setSaving(false);
    router.refresh();
    alert("Store settings saved!");
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading settings...</div>;

  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-bold mb-6">{storeId ? "Store Settings" : "Create Your Store"}</h2>
      <form onSubmit={handleSave} className="bg-white dark:bg-[#16181C] p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 space-y-5">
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
        <button type="submit" disabled={saving} className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-xl font-semibold hover:bg-gray-800 dark:hover:bg-gray-200 disabled:opacity-50">
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
}
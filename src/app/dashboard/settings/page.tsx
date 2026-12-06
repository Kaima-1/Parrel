"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { FormPaneSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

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
  const [announcement, setAnnouncement] = useState("");
  const [sizeGuide, setSizeGuide] = useState("");
  const [returnPolicy, setReturnPolicy] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [vacation, setVacation] = useState(false);
  const [promoOn, setPromoOn] = useState(false);
  const [slides, setSlides] = useState<{ id: string; title: string; text: string; image_url: string; button: string; target: "items" | "deals" }[]>([]);
  const [slideUp, setSlideUp] = useState("");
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
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");

    setUserId(user.id);
    const { data } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
    if (data) {
      setLogoUrl(data.logo_url || "");
      setBannerUrl(data.banner_url || "");
      setPublished(data.published !== false);
      setAnnouncement(data.announcement || "");
      setReturnPolicy(data.return_policy || "");
      setSizeGuide(data.size_guide || "");
      setContactPhone(data.contact_phone || "");
      setVacation(!!data.vacation_mode);
      setPromoOn(!!data.promo_enabled);
      const saved = Array.isArray(data.promo_slides) ? data.promo_slides : [];
      const base = saved.length ? saved : (data.promo_title || data.promo_text || data.promo_image_url ? [{ id: "s1", title: data.promo_title, text: data.promo_text, image_url: data.promo_image_url, button: data.promo_button, target: data.promo_target }] : []);
      setSlides(base.map((x: any, k: number) => ({ id: x.id || `s${k + 1}`, title: x.title || "", text: x.text || "", image_url: x.image_url || "", button: x.button || "", target: x.target === "deals" ? "deals" : "items" })));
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
    const { data: { user } } = await getAuthUser(supabase);

    if (storeId) {
      const { error } = await supabase.from("stores").update({
        name, handle: handle.toLowerCase().replace(/\s+/g, ''), description,
        logo_url: logoUrl || null, banner_url: bannerUrl || null, published,
        announcement: announcement.trim() || null, size_guide: sizeGuide.trim() || null, return_policy: returnPolicy.trim() || null, contact_phone: contactPhone.trim() || null, vacation_mode: vacation,
        promo_enabled: promoOn, promo_slides: slides.map((x) => ({ ...x, title: x.title.trim(), text: x.text.trim(), button: x.button.trim() })).filter((x) => x.title || x.text || x.image_url),
      }).eq("id", storeId);
      if (error) { setSaving(false); setMessage(error.code === "23505" ? "That handle is already taken." : "Could not save. Run the latest SQL (130) first, then try again."); return; }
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

  const patchSlide = (id: string, patch: Partial<(typeof slides)[number]>) => setSlides((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const pickSlideImage = async (e: React.ChangeEvent<HTMLInputElement>, id: string) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setSlideUp(id);
    try { patchSlide(id, { image_url: await uploadMedia(supabase, userId, file, "store-promo") }); }
    catch (err) { console.error(err); setMessage("Could not upload that image."); }
    finally { setSlideUp(""); }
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

  if (loading) return <LoadingGate><FormPaneSkeleton /></LoadingGate>;

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight mb-6">{storeId ? "Store Settings" : "Create Your Store"}</h2>
        <form onSubmit={handleSaveStore} className="overflow-hidden ui-card">
          <div className="relative">
            <div className="h-32 bg-gradient-to-r from-gray-800 to-gray-900 overflow-hidden">{bannerUrl && <img src={bannerUrl} alt="" className="w-full h-full object-cover" />}</div>
            <label className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-semibold cursor-pointer hover:bg-black/70">
              {uploading === "banner" ? "Uploading..." : "Change banner"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e, "banner")} />
            </label>
            <div className="absolute -bottom-9 left-6">
              <div className="w-20 h-20 rounded-3xl border-4 border-[var(--app-bg)] bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center text-2xl font-bold text-gray-400">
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
            <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Handle</label>
            <input type="text" value={handle} onChange={e => setHandle(e.target.value.toLowerCase().replace(/\s+/g, ''))} required className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
          </div>
          {storeId && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Announcement</label>
                <textarea value={announcement} onChange={(e) => setAnnouncement(e.target.value)} rows={2} placeholder="Shown at the top of your store, for example a sale or a delay" className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
              </div>
              <div className="space-y-3 border-t border-gray-200 dark:border-gray-800 pt-4">
                <label className="flex items-center justify-between gap-4">
                  <span><span className="block text-sm font-semibold">Home banner</span><span className="block text-[12.5px] text-gray-500">A banner with up to 6 slides, right under the tabs on your store&apos;s Home tab</span></span>
                  <input type="checkbox" checked={promoOn} onChange={(e) => setPromoOn(e.target.checked)} className="w-5 h-5 accent-[var(--accent)] shrink-0" />
                </label>
                {promoOn && (
                  <div className="space-y-4">
                    {slides.map((sl, k) => (
                      <div key={sl.id} className="space-y-3 rounded-3xl border border-gray-200 dark:border-gray-800 p-3">
                        <div className="flex items-center justify-between"><span className="text-[13px] font-bold">Slide {k + 1}</span><button type="button" onClick={() => setSlides((l) => l.filter((x) => x.id !== sl.id))} className="text-[13px] font-semibold text-red-500">Remove slide</button></div>
                        <div className="relative h-28 rounded-2xl overflow-hidden bg-gradient-to-br from-[#5a001e] to-[#0A084B] text-white">
                          {sl.image_url && <img src={sl.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                          <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent p-4 flex flex-col justify-center">
                            <p className="font-black text-[17px] leading-tight break-words">{sl.title || "Your banner title"}</p>
                            <p className="text-[12.5px] opacity-90 break-words">{sl.text || "A short line about the offer"}</p>
                          </div>
                        </div>
                        <label className="inline-flex h-10 px-4 items-center rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold cursor-pointer press">
                          {slideUp === sl.id ? "Uploading..." : sl.image_url ? "Change picture" : "Add picture"}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => pickSlideImage(e, sl.id)} />
                        </label>
                        {sl.image_url && <button type="button" onClick={() => patchSlide(sl.id, { image_url: "" })} className="ml-3 text-sm font-semibold text-red-500">Remove picture</button>}
                        <input value={sl.title} onChange={(e) => patchSlide(sl.id, { title: e.target.value })} maxLength={60} placeholder="Title, for example Weekend sale" className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-2xl px-4 h-11 outline-none focus:ring-2 focus:ring-blue-500" />
                        <input value={sl.text} onChange={(e) => patchSlide(sl.id, { text: e.target.value })} maxLength={120} placeholder="One line, for example Up to 30 percent off" className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-2xl px-4 h-11 outline-none focus:ring-2 focus:ring-blue-500" />
                        <div className="flex gap-2">
                          <input value={sl.button} onChange={(e) => patchSlide(sl.id, { button: e.target.value })} maxLength={20} placeholder="Button, for example Shop now" className="flex-1 min-w-0 bg-transparent border border-gray-300 dark:border-gray-700 rounded-2xl px-4 h-11 outline-none focus:ring-2 focus:ring-blue-500" />
                          <select value={sl.target} onChange={(e) => patchSlide(sl.id, { target: e.target.value === "deals" ? "deals" : "items" })} className="bg-transparent border border-gray-300 dark:border-gray-700 rounded-2xl px-3 h-11 outline-none">
                            <option value="items">Opens Items</option>
                            <option value="deals">Opens Deals</option>
                          </select>
                        </div>
                      </div>
                    ))}
                    {slides.length < 6 && <button type="button" onClick={() => setSlides((l) => [...l, { id: `s${Date.now().toString(36)}`, title: "", text: "", image_url: "", button: "", target: "items" }])} className="h-10 px-5 rounded-full border border-dashed border-gray-400 dark:border-gray-600 text-sm font-semibold press">+ Add slide ({slides.length}/6)</button>}
                    <p className="text-[12px] text-gray-500">Slides fade one after another. Remember to press Save Settings below.</p>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Return and refund policy</label>
                <textarea value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} rows={3} placeholder="Shown on every product under Delivery and returns" className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Size guide</label>
                <textarea value={sizeGuide} onChange={(e) => setSizeGuide(e.target.value.slice(0, 2000))} rows={5} placeholder={"One size on each line, for example:\nS  |  Chest 36 in  |  Waist 30 in\nM  |  Chest 38 in  |  Waist 32 in"} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none resize-none font-mono text-sm" />
                <p className="text-xs text-gray-500 mt-1">Shoppers see this as a Size guide on your products.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Contact phone</label>
                <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <div><p className="text-sm font-semibold">Take a break</p><p className="text-xs text-gray-500">{vacation ? "Orders are paused. Shoppers can still browse." : "Pause orders while you are away."}</p></div>
                <button type="button" role="switch" aria-checked={vacation} onClick={() => setVacation((v) => !v)} aria-label="Take a break" className={`w-12 h-7 shrink-0 rounded-full flex items-center px-1 transition-colors ${vacation ? "bg-amber-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${vacation ? "translate-x-5" : ""}`} /></button>
              </div>
            </>
          )}
          {storeId && (
            <div className="flex items-center justify-between py-2">
              <div><p className="text-sm font-semibold">Store visibility</p><p className="text-xs text-gray-500">{published ? "Public: customers can find your store." : "Hidden: only you can see your store."}</p></div>
              <button type="button" onClick={() => setPublished((v) => !v)} aria-label="Toggle store visibility" className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors ${published ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${published ? "translate-x-5" : ""}`} /></button>
            </div>
          )}
          {message && <p className="text-sm font-medium text-blue-600 dark:text-blue-400">{message}</p>}
          <button type="submit" disabled={saving} className="w-full h-12 ui-btn rounded-full font-semibold hover:opacity-85 disabled:opacity-50">
            {saving ? "Saving..." : "Save Settings"}
          </button>
          </div>
        </form>
      </div>

      {storeId && (
        <div className="max-w-2xl">
          <h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight mb-4">Delivery Zones</h2>
          <p className="text-sm text-gray-500 mb-4">Add shipping locations and fees for your customers.</p>
          
          <div className="p-6 space-y-4 mb-4 ui-card">
            {zones.map(zone => (
              <div key={zone.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-black/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                <div>
                  <p className="font-bold">{zone.name}</p>
                  <p className="text-sm text-gray-500">₦{(zone.fee / 100).toFixed(2)}</p>
                </div>
                <button onClick={() => deleteZone(zone.id)} className="h-10 px-3 rounded-full text-red-500 text-sm active:bg-red-50 dark:active:bg-red-900/20">Remove</button>
              </div>
            ))}

            <form onSubmit={addZone} className="flex flex-col md:flex-row gap-3 pt-2">
              <input type="text" placeholder="Zone Name (e.g. Lagos)" value={newZoneName} onChange={e => setNewZoneName(e.target.value)} required className="flex-1 bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none" />
              <input type="number" placeholder="Fee (₦)" value={newZoneFee} onChange={e => setNewZoneFee(e.target.value)} required className="w-full md:w-32 bg-transparent border border-gray-300 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none" />
              <button type="submit" className="bg-blue-600 text-white px-6 h-11 rounded-full text-sm font-semibold hover:bg-blue-700">Add</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import Navbar from "@/components/layout/Navbar";
import { Icon, PageHeader } from "@/components/ui/Surface";
import { uploadMedia } from "@/lib/social";
import { haptics } from "@/lib/haptics";
import { StoreSettingsSkeleton } from "@/components/ui/PageSkeletons";

const camera = "M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM15 13a3 3 0 11-6 0 3 3 0 016 0z";
const glass = "inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[13px] font-semibold text-white cursor-pointer press backdrop-blur-xl border border-white/25 bg-black/35";

/** Store settings: the same kind of page as Edit profile, for the store's banner, logo, name and about text. Everything else stays in the store dashboard settings. */
export default function StoreProfileSettings() {
  const supabase = createClient();
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [phone, setPhone] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [products, setProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"" | "logo" | "banner">("");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      setUserId(user.id);
      const { data } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
      if (!data) return router.replace("/store/create");
      setStoreId(data.id); setName(data.name || ""); setHandle(data.handle || ""); setDescription(data.description || ""); setLocation(data.location || "");
      setAnnouncement(data.announcement || ""); setPhone(data.contact_phone || ""); setLogoUrl(data.logo_url || ""); setBannerUrl(data.banner_url || "");
      setLoading(false);
      const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", data.id);
      setProducts(count || 0);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>, kind: "logo" | "banner") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setUploading(kind); setError("");
    try {
      const url = await uploadMedia(supabase, userId, file, `store-${kind}`);
      if (kind === "logo") setLogoUrl(url); else setBannerUrl(url);
    } catch (err) { console.error(err); setError("Could not upload that image. Please try again."); }
    finally { setUploading(""); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) return;
    const h = handle.toLowerCase().replace(/[^a-z0-9_.]/g, "");
    if (name.trim().length < 2) return setError("Give your store a name.");
    if (h.length < 3) return setError("The store handle needs at least 3 letters or numbers.");
    setSaving(true); setError("");
    const { error: saveErr } = await supabase.from("stores").update({
      name: name.trim(), handle: h, location: location.trim() || null, description: description.trim(), announcement: announcement.trim() || null,
      contact_phone: phone.trim() || null, logo_url: logoUrl || null, banner_url: bannerUrl || null,
    }).eq("id", storeId);
    if (saveErr) { setSaving(false); return setError(saveErr.code === "23505" ? "That handle is already taken." : "Could not save your changes."); }
    haptics.success();
    router.push(`/store/${h}`);
  };

  if (loading) return <StoreSettingsSkeleton />;
  return (
    <div className="ui-page flex flex-col md:flex-row min-h-screen">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <PageHeader title="Store settings" back={handle ? `/store/${handle}` : "/dashboard"} />
        <form onSubmit={save} className="ui-wrap !max-w-[620px] pt-4 space-y-3 md:space-y-4">
          <section className="ui-card">
            <div className="relative">
              <div className="h-32 md:h-44 bg-gradient-to-br from-[var(--hero-a)] to-[var(--hero-b)] overflow-hidden rounded-[28px]">
                {bannerUrl && <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />}
              </div>
              <input type="file" accept="image/*" id="store-banner-file" className="hidden" onChange={(e) => pick(e, "banner")} />
              <label htmlFor="store-banner-file" className={`${glass} absolute top-3 right-3`}><Icon d={camera} className="w-4 h-4" stroke={2} />{uploading === "banner" ? "Uploading..." : "Banner"}</label>
              <div className="absolute -bottom-11 left-5">
                <div className="w-[92px] h-[92px] rounded-[26px] border-4 border-[var(--app-bg)] bg-white dark:bg-[#0A084B] flex items-center justify-center text-3xl font-black text-[var(--accent)] overflow-hidden shadow-lg">
                  {logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" /> : name.charAt(0).toUpperCase() || "S"}
                </div>
                <input type="file" accept="image/*" id="store-logo-file" className="hidden" onChange={(e) => pick(e, "logo")} />
                <label htmlFor="store-logo-file" aria-label="Change store logo" className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer press text-white backdrop-blur-xl border border-white/30 bg-[var(--accent)]">
                  {uploading === "logo" ? <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> : <Icon d={camera} className="w-4 h-4" stroke={2} />}
                </label>
              </div>
            </div>
            <div className="h-12 md:h-14" />
          </section>

          <section className="ui-card p-4 md:p-5 space-y-3 md:space-y-4">
            <div><label className="block text-[13px] font-semibold text-gray-500 mb-1.5 px-1">Store name</label><input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="ui-field" /></div>
            <div><label className="block text-[13px] font-semibold text-gray-500 mb-1.5 px-1">Store handle</label><input type="text" value={handle} onChange={(e) => setHandle(e.target.value)} required autoCapitalize="none" autoCorrect="off" className="ui-field" /></div>
            <div>
              <div className="flex items-baseline justify-between mb-1.5 px-1"><label className="text-[13px] font-semibold text-gray-500">Location</label><span className="text-xs text-gray-500">{location.length}/40</span></div>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={40} className="ui-field" placeholder="Where is your store based? (optional)" />
            </div>
            <div>
              <div className="flex items-baseline justify-between mb-1.5 px-1"><label className="text-[13px] font-semibold text-gray-500">About the store</label><span className="text-xs text-gray-500">{description.length}/300</span></div>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={300} className="ui-field resize-none !rounded-3xl md:min-h-[96px]" placeholder="What does your store sell?" />
            </div>
            <div>
              <div className="flex items-baseline justify-between mb-1.5 px-1"><label className="text-[13px] font-semibold text-gray-500">Announcement</label><span className="text-xs text-gray-500">{announcement.length}/160</span></div>
              <input type="text" value={announcement} onChange={(e) => setAnnouncement(e.target.value)} maxLength={160} className="ui-field" placeholder="Shown at the top of your store (optional)" />
            </div>
            <div><label className="block text-[13px] font-semibold text-gray-500 mb-1.5 px-1">Contact phone</label><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="ui-field" placeholder="Optional" /></div>
            {error && <p className="text-sm text-red-500 px-1">{error}</p>}
          </section>

          <section className="ui-card p-4 md:p-5">
            <h2 className="text-[16px] font-bold">Products on your store page</h2>
            <p className="mt-1.5 text-[13.5px] text-gray-500 dark:text-gray-400">Your store page shows how many products you have ({products.toLocaleString()} now) instead of follower counts.</p>
          </section>

          <Link href="/dashboard/settings" className="ui-card p-4 md:p-5 flex items-center justify-between press">
            <span><span className="block text-[16px] font-bold">More store settings</span><span className="block mt-0.5 text-[13.5px] text-gray-500 dark:text-gray-400">Policies, promo slides, delivery zones and break mode</span></span>
            <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </Link>

          <button type="submit" disabled={saving || !!uploading} className="ui-btn w-full h-12 text-[15px]">{saving ? "Saving..." : "Save changes"}</button>
        </form>
      </main>
    </div>
  );
}

"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { Icon, PageHeader } from "@/components/ui/Surface";
import { uploadMedia } from "@/lib/social";
import { checkUsername } from "@/lib/validators";

export default function EditProfilePage() {
  const supabase = createClient();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"" | "avatar" | "banner">("");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      setUserId(user.id);
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (data) {
        setDisplayName(data.display_name || "");
        setUsername(data.username || "");
        setBio(data.bio || "");
        setAvatarUrl(data.avatar_url || "");
        setBannerUrl(data.banner_url || "");
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>, kind: "avatar" | "banner") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setUploading(kind);
    setError("");
    try {
      const url = await uploadMedia(supabase, userId, file, kind);
      if (kind === "avatar") setAvatarUrl(url);
      else setBannerUrl(url);
    } catch (err) {
      console.error(err);
      setError("Could not upload that image. Please try again.");
    } finally {
      setUploading("");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const check = checkUsername(username);
    if (!check.ok) return setError(check.message);
    setSaving(true);
    setError("");
    const { error: saveError } = await supabase
      .from("profiles")
      .update({
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        avatar_url: avatarUrl || null,
        banner_url: bannerUrl || null,
      })
      .eq("id", userId);
    if (saveError) {
      console.error(saveError);
      setError(saveError.code === "23505" ? "That username is already taken." : "Could not save your changes.");
      setSaving(false);
      return;
    }
    router.push("/profile");
  };

  if (loading) return null;

  const camera = "M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM15 13a3 3 0 11-6 0 3 3 0 016 0z";
  const glass = "inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[13px] font-semibold text-white cursor-pointer press backdrop-blur-xl border border-white/25 bg-black/35";
  return (
    <div className="ui-page flex flex-col md:flex-row min-h-screen">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <PageHeader title="Edit profile" back="/profile" />
        <form onSubmit={handleSave} className="ui-wrap !max-w-[620px] pt-3 md:pt-4 space-y-3 md:space-y-4">
          {/* Banner and picture, with glass buttons on top of the banner */}
          <section className="ui-card">
            <div className="relative">
              <div className="h-24 md:h-44 bg-gradient-to-br from-[var(--hero-a)] to-[var(--hero-b)] overflow-hidden rounded-[28px]">
                {bannerUrl && <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />}
              </div>
              <input type="file" accept="image/*" id="banner-file" className="hidden" onChange={(e) => pickImage(e, "banner")} />
              <label htmlFor="banner-file" className={`${glass} absolute top-3 right-3`}>
                <Icon d={camera} className="w-4 h-4" stroke={2} />{uploading === "banner" ? "Uploading..." : "Banner"}
              </label>
              <div className="absolute -bottom-9 md:-bottom-11 left-5">
                <div className="w-[72px] h-[72px] md:w-[92px] md:h-[92px] rounded-full border-4 border-[var(--app-bg)] bg-white dark:bg-[#0A084B] flex items-center justify-center text-3xl font-black text-[var(--accent)] overflow-hidden shadow-lg">
                  {avatarUrl ? <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" /> : displayName.charAt(0) || "U"}
                </div>
                <input type="file" accept="image/*" id="avatar-file" className="hidden" onChange={(e) => pickImage(e, "avatar")} />
                <label htmlFor="avatar-file" aria-label="Change profile picture" className="absolute -bottom-0.5 -right-0.5 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer press text-white backdrop-blur-xl border border-white/30 bg-[var(--accent)]/85 shadow-md">
                  {uploading === "avatar" ? <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> : <Icon d={camera} className="w-[18px] h-[18px]" stroke={2} />}
                </label>
              </div>
            </div>
            <div className="h-10 md:h-14" />
          </section>

          <section className="ui-card p-3.5 md:p-5 space-y-2.5 md:space-y-4">
            <div>
              <label className="block text-[13px] font-semibold text-gray-500 mb-1 md:mb-1.5 px-1">Display name</label>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required className="ui-field !py-2.5 md:!py-3" />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-gray-500 mb-1 md:mb-1.5 px-1">Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required autoCapitalize="none" autoCorrect="off" className="ui-field !py-2.5 md:!py-3" />
            </div>
            <div>
              <div className="flex items-baseline justify-between mb-1 md:mb-1.5 px-1">
                <label className="text-[13px] font-semibold text-gray-500">Bio</label>
                <span className="text-xs text-gray-500">{bio.length}/160</span>
              </div>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} maxLength={160} className="ui-field resize-none !rounded-3xl !py-2.5 md:!py-3 md:min-h-[96px]" placeholder="Tell us about yourself..." />
            </div>
            {error && <p className="text-sm text-red-500 px-1">{error}</p>}
          </section>

          <button type="submit" disabled={saving || !!uploading} className="ui-btn w-full h-11 md:h-12 text-[15px]">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>
      </main>
    </div>
  );
}

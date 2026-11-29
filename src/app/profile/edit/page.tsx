"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { uploadMedia } from "@/lib/social";
import { checkUsername } from "@/lib/validators";

const inputClass =
  "w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none text-gray-900 dark:text-white transition-colors";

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

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 max-w-xl mx-auto w-full pb-24 md:pb-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold">Edit Profile</h1>
          <button onClick={() => router.back()} className="text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors">Cancel</button>
        </div>

        <form onSubmit={handleSave} className="bg-white dark:bg-[#0A084B] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden transition-colors">
          {/* Banner and profile picture */}
          <div className="relative">
            <div className="h-36 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 overflow-hidden">
              {bannerUrl && <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />}
            </div>
            <input type="file" accept="image/*" id="banner-file" className="hidden" onChange={(e) => pickImage(e, "banner")} />
            <label htmlFor="banner-file" className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-semibold cursor-pointer hover:bg-black/70">
              {uploading === "banner" ? "Uploading..." : "Change banner"}
            </label>
            <div className="absolute -bottom-10 left-6">
              <div className="w-20 h-20 rounded-full border-4 border-white dark:border-[#0A084B] bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-3xl font-bold text-gray-400 overflow-hidden">
                {avatarUrl ? <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" /> : displayName.charAt(0) || "U"}
              </div>
              <input type="file" accept="image/*" id="avatar-file" className="hidden" onChange={(e) => pickImage(e, "avatar")} />
              <label htmlFor="avatar-file" aria-label="Change profile picture" className="absolute -bottom-1 -right-1 p-1.5 bg-blue-600 text-white rounded-full cursor-pointer hover:bg-blue-700 shadow-md">
                {uploading === "avatar" ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                )}
              </label>
            </div>
          </div>

          <div className="p-6 pt-14 space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display Name</label>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={160} className={`${inputClass} resize-none`} placeholder="Tell us about yourself..." />
              <p className="text-xs text-gray-500 mt-1 text-right">{bio.length}/160</p>
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="submit" disabled={saving || !!uploading} className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-xl font-semibold hover:opacity-85 disabled:opacity-50 transition-opacity">
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

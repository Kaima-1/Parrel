"use client";
import BottomSheet from "@/components/ui/BottomSheet";
import { showToast } from "@/lib/toast";
import LoadingGate from "@/components/ui/LoadingGate";
import { ProfileSkeleton, AppShellSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackView } from "@/lib/track";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import { useStories } from "@/components/providers/StoriesProvider";
import ProfileTimeline from "@/features/profile/ProfileTimeline";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import AnchoredMenu from "@/components/ui/AnchoredMenu";
import { getFollowingIds, setFollow, uploadMedia } from "@/lib/social";
import { confirmUnfollow } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";
import { cachedProfile, cacheProfile } from "@/lib/profileCache";

type TabKey = "posts" | "reposts" | "saved" | "tagged" | "outfits";

const fmt = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : String(n));
const PIN = "M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z";
const HANGER = "M12 3.5a2.2 2.2 0 011 4.15c-.6.3-1 .8-1 1.45v.4m0 0l8.4 5.7c.9.6.5 2-.6 2H4.2c-1.1 0-1.5-1.4-.6-2L12 10z";

/** The + on the profile picture: a round button that stretches to the right into an "Add story" pill for a moment when the page opens, then shrinks back. Its left edge never moves. */
function AddStoryPill({ uploading }: { uploading: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setOpen(true), 250);
    const b = setTimeout(() => setOpen(false), 250 + 380 + 1500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <label
      htmlFor="story-upload"
      aria-label="Add story"
      className={`absolute z-20 bottom-1 left-[calc(100%-36px)] h-8 rounded-full overflow-hidden cursor-pointer press flex items-center text-white border-2 border-[var(--app-bg)] bg-[var(--accent)] shadow-md [-webkit-backdrop-filter:blur(14px)] backdrop-blur-md transition-[width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? "w-[112px]" : "w-8"} ${uploading ? "pointer-events-none" : ""}`}
    >
      <span className="w-7 h-7 shrink-0 flex items-center justify-center">
        {uploading ? (
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} d="M12 5v14M5 12h14" /></svg>
        )}
      </span>
      <span className={`whitespace-nowrap text-[12.5px] font-bold pr-3 transition-opacity duration-200 ${open ? "opacity-100 delay-150" : "opacity-0"}`}>{uploading ? "Posting..." : "Add story"}</span>
    </label>
  );
}

// One profile screen for both /profile (yours) and /user/[username] (anyone else), so they always match.
export default function ProfileView({ profileId }: { profileId: string }) {
  const supabase = createClient();
  const router = useRouter();

  const [me, setMe] = useState<any>(null);
  const [safetyMenu, setSafetyMenu] = useState<null | "main" | "report">(null);
  const [safetyNote, setSafetyNote] = useState("");
  const [profile, setProfile] = useState<any>(() => cachedProfile(profileId));
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const { hasStory, openStory, refresh: refreshStories } = useStories();
  const [tab, setTab] = useState<TabKey>("posts");
  const [tabPosts, setTabPosts] = useState<Record<string, any[]>>({});
  const [tabLoading, setTabLoading] = useState(false);
  const [listType, setListType] = useState<"followers" | "following" | null>(null);
  const [listUsers, setListUsers] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<"" | "avatar" | "banner" | "story">("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const tabsRef = useRef<HTMLDivElement>(null);
  const isOwn = !!me && me.id === profileId;

  const loadCounts = useCallback(async () => {
    const [followers, following] = await Promise.all([
      supabase.from("follows").select("id", { count: "exact", head: true }).eq("following_id", profileId),
      supabase.from("follows").select("id", { count: "exact", head: true }).eq("follower_id", profileId),
    ]);
    setCounts({ followers: followers.count || 0, following: following.count || 0 });
  }, [profileId, supabase]);

  const loadAll = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    setMe(user);

    const { data: profileData } = await supabase.from("profiles").select("*").eq("id", profileId).maybeSingle();
    setProfile(profileData);
    cacheProfile(profileData);
    if (!profileData) return setReady(true);

    const { data: postsData } = await supabase
      .from("posts")
      .select("*, profiles ( display_name, username, avatar_url )")
      .eq("user_id", profileId)
      .order("created_at", { ascending: false });
    // Pinned posts come first (newest pin first), then the rest by date
    const ordered = [...(postsData || [])].sort((a: any, b: any) => (b.pinned_at ? 1 : 0) - (a.pinned_at ? 1 : 0) || (a.pinned_at && b.pinned_at ? (a.pinned_at < b.pinned_at ? 1 : -1) : 0));
    setPosts(ordered);

    const [{ data: storeData }, following] = await Promise.all([
      supabase.from("stores").select("*").eq("owner_id", profileId).maybeSingle(),
      getFollowingIds(supabase, user.id),
    ]);
    setStore(storeData);
    setMyFollowing(following);
    setIsFollowing(following.includes(profileId));
    setTabPosts({});
    await loadCounts();
    setReady(true);
  }, [profileId, router, supabase, loadCounts]);

  // Pinning a post from its menu re-sorts this profile
  useEffect(() => {
    const again = () => { loadAll(); };
    window.addEventListener("parrel:post-pinned", again);
    return () => window.removeEventListener("parrel:post-pinned", again);
  }, [loadAll]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { trackView(supabase, "profile", profileId); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const toggleFollow = async () => {
    if (!me || isOwn || busy) return;
    const was = isFollowing;
    if (was && !(await confirmUnfollow(profile?.username))) return;
    haptics.select();
    setBusy(true);
    setIsFollowing(!was);
    setCounts((c) => ({ ...c, followers: c.followers + (was ? -1 : 1) }));
    try {
      await setFollow(supabase, me.id, profileId, !was);
      setMyFollowing((prev) => (was ? prev.filter((id) => id !== profileId) : [...prev, profileId]));
    } catch (err) {
      console.error(err);
      setIsFollowing(was);
      setCounts((c) => ({ ...c, followers: c.followers + (was ? 1 : -1) }));
      setError("Could not update follow. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // Reposts, Saved and Tagged load on demand. 
  const loadTab = useCallback(async (key: TabKey) => {
    if (key === "posts" || !me) return;
    setTabLoading(true);
    try {
      const embed = "post:posts ( *, profiles ( display_name, username, avatar_url ) )";
      const pick = (r: any) => (Array.isArray(r.post) ? r.post[0] : r.post);
      let items: any[] = [];

      if (key === "reposts") {
        const { data, error: qErr } = await supabase.from("reposts").select(`caption, created_at, ${embed}`).eq("user_id", profileId).order("created_at", { ascending: false });
        if (qErr) throw qErr;
        items = (data || []).filter(pick).map((r: any) => ({ kind: "post", post: pick(r), caption: r.caption, at: r.created_at }));
      } else if (key === "tagged") {
        const { data, error: qErr } = await supabase.from("post_tags").select(`created_at, ${embed}`).eq("tagged_user_id", profileId).order("created_at", { ascending: false });
        if (qErr) throw qErr;
        items = (data || []).filter(pick).map((r: any) => ({ kind: "post", post: pick(r), at: r.created_at }));
      } else if (key === "outfits") {
        // Outfits are your posts that have a product attached
        const ids = posts.map((p: any) => p.id);
        if (ids.length) {
          const { data, error: qErr } = await supabase.from("post_products").select("post_id").in("post_id", ids);
          if (qErr) throw qErr;
          const tagged = new Set((data || []).map((r: any) => r.post_id));
          items = posts.filter((p: any) => tagged.has(p.id)).map((p: any) => ({ kind: "post", post: p }));
        }
      } else {
        const postSaves = await supabase.from("saves").select(`created_at, ${embed}`).eq("user_id", me.id).order("created_at", { ascending: false });
        if (postSaves.error) throw postSaves.error;
        items = (postSaves.data || []).filter(pick).map((r: any) => ({ kind: "post", post: pick(r), at: r.created_at }));
      }
      setTabPosts((prev) => ({ ...prev, [key]: items }));
    } catch (err) {
      console.error(err);
      setTabPosts((prev) => ({ ...prev, [key]: [] }));
    } finally {
      setTabLoading(false);
    }
  }, [me, profileId, supabase, posts]);

  useEffect(() => {
    if (tab !== "posts" && tabPosts[tab] === undefined) loadTab(tab);
  }, [tab, tabPosts, loadTab]);

  const addStory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !isOwn) return;
    setUploading("story");
    setError("");
    try {
      const url = await uploadMedia(supabase, me.id, file, "story");
      const { error: insErr } = await supabase.from("stories").insert({ user_id: me.id, media_url: url });
      if (insErr) throw insErr;
      await refreshStories();
    } catch (err) {
      console.error(err);
      setError("Could not post your story.");
    } finally {
      setUploading("");
    }
  };

  const openList = async (type: "followers" | "following") => {
    setListType(type);
    setListUsers([]);
    const col = type === "followers" ? "following_id" : "follower_id";
    const embed = type === "followers" ? "follows_follower_id_fkey" : "follows_following_id_fkey";
    const { data, error: qErr } = await supabase
      .from("follows")
      .select(`id, person:profiles!${embed} ( id, username, display_name, avatar_url )`)
      .eq(col, profileId)
      .order("created_at", { ascending: false });
    if (qErr) console.error(qErr);
    setListUsers((data || []).map((r: any) => (Array.isArray(r.person) ? r.person[0] : r.person)).filter(Boolean));
  };

  const toggleListFollow = async (targetId: string, name?: string) => {
    if (!me || targetId === me.id) return;
    const was = myFollowing.includes(targetId);
    if (was && !(await confirmUnfollow(name))) return;
    setMyFollowing((prev) => (was ? prev.filter((id) => id !== targetId) : [...prev, targetId]));
    try {
      await setFollow(supabase, me.id, targetId, !was);
      if (isOwn) await loadCounts();
    } catch (err) {
      console.error(err);
      setMyFollowing((prev) => (was ? [...prev, targetId] : prev.filter((id) => id !== targetId)));
    }
  };

  const profileHasStory = hasStory(profileId);
  const tabs: { key: TabKey; label: string }[] = [
    { key: "posts", label: "Posts" },
    { key: "reposts", label: "Reposts" },
    ...(isOwn ? [{ key: "saved" as TabKey, label: "Saved" }] : []),
    { key: "tagged", label: "Tagged" },
  ];
  // Every section is a timeline of full posts, like a Twitter profile.
  const items: any[] = tab === "posts" ? posts.map((p) => ({ kind: "post", post: p })) : tabPosts[tab];
  const shown = items || [];
  const postCount = posts.length;
  const showFollowers = profile?.show_followers !== false;
  const showFollowing = profile?.show_following === true;
  const showPosts = profile?.show_posts === true;
  const openOutfits = () => {
    haptics.select();
    setTab((t) => (t === "outfits" ? "posts" : "outfits"));
    setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const emptyText: Record<TabKey, string> = {
    posts: "No posts yet.",
    reposts: "No reposts yet.",
    saved: "Nothing saved yet. Tap the bookmark on a post to keep it here.",
    tagged: "No tagged posts yet.",
    outfits: "No outfits yet. Posts with a product attached show up here.",
  };

  if (!ready) return <AppShellSkeleton><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
  if (!profile) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100">
        <Navbar />
        <main className="flex-1 p-10 text-center text-gray-500">User not found.</main>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors overflow-x-clip">
      <Navbar />
      {/* Someone else's profile: a glass back button on the banner (cart and bell come from the Navbar) */}
      {!isOwn && (
        <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label="Back" className="md:hidden glass-circle absolute z-[60] left-3" style={{ top: "calc(env(safe-area-inset-top, 0px) + 10px)" }}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
        </button>
      )}
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="relative">
          <div className={`relative h-[calc(10.5rem+env(safe-area-inset-top,0px))] md:h-56 w-full bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 overflow-hidden`}>
            {profile.banner_url && <img src={profile.banner_url} alt="" className="w-full h-full object-cover" />}
            {/* A soft shade at the top keeps the status bar and the glass buttons readable on bright banners */}
            <span aria-hidden className="md:hidden absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent pointer-events-none" />
          </div>


          <div className="max-w-4xl mx-auto px-4 md:px-8">
            {/* Picture sits high in the banner; the names take the strip beside its lower half */}
            <div className="relative -mt-[68px] mb-3 flex items-end gap-3">
              <div className="relative shrink-0">
                <button onClick={() => profileHasStory && openStory(profileId)} className={profileHasStory ? "cursor-pointer" : "cursor-default"} aria-label="View story">
                  <div className="rounded-full border-4 border-white dark:border-[#000017] bg-[var(--app-bg)]">
                    <Avatar url={profile.avatar_url} name={profile.username} size={profileHasStory ? 104 : 112} ring={profileHasStory} className="text-4xl" />
                  </div>
                </button>
                {isOwn && (
                  <>
                    <input type="file" accept="image/*,video/*" className="hidden" id="story-upload" onChange={addStory} />
                    <AddStoryPill uploading={uploading === "story"} />
                  </>
                )}
              </div>
              <div className="min-w-0 flex-1 pb-1.5">
                <h1 className="text-[22px] leading-6 font-bold truncate">{profile.display_name}</h1>
                <p className="text-[14px] leading-5 text-gray-500 dark:text-gray-400 truncate">@{profile.username}</p>
              </div>
            </div>

            {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

            <div className="mb-4">
              {profile.location && (
                <div className="inline-flex items-center gap-1.5 h-8 px-3 mb-2.5 max-w-full rounded-full ui-glass text-[13px] font-semibold">
                  <svg className="w-4 h-4 shrink-0 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={PIN} /></svg>
                  <span className="truncate">{profile.location}</span>
                </div>
              )}
              <p className="text-gray-800 dark:text-gray-200 max-w-lg whitespace-pre-wrap break-words">{profile.bio || "No bio yet."}</p>
            </div>

            {/* Whatever is switched on shares the row equally; Outfits is always last */}
            <div className="flex items-center gap-2 mb-3">
              {showFollowers && (
                <button onClick={() => openList("followers")} className="flex-1 min-w-0 flex flex-col items-center leading-tight press">
                  <span className="text-[18px] font-bold">{fmt(counts.followers)}</span>
                  <span className="text-[12.5px] text-gray-500 dark:text-gray-400">Followers</span>
                </button>
              )}
              {showPosts && (
                <div className="flex-1 min-w-0 flex flex-col items-center leading-tight">
                  <span className="text-[18px] font-bold">{fmt(postCount)}</span>
                  <span className="text-[12.5px] text-gray-500 dark:text-gray-400">Posts</span>
                </div>
              )}
              {showFollowing && (
                <button onClick={() => openList("following")} className="flex-1 min-w-0 flex flex-col items-center leading-tight press">
                  <span className="text-[18px] font-bold">{fmt(counts.following)}</span>
                  <span className="text-[12.5px] text-gray-500 dark:text-gray-400">Following</span>
                </button>
              )}
              <button onClick={openOutfits} aria-pressed={tab === "outfits"} className={`flex-1 min-w-0 h-11 ui-btn-ghost press text-[14px] ${tab === "outfits" ? "!border-[var(--accent)] text-[var(--accent)]" : ""}`}>
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={HANGER} /></svg>
                Outfits
              </button>
            </div>

            <div className="flex items-center gap-2 mb-5">
              {isOwn ? (
                store && <Link href="/dashboard" className="flex-1 h-11 ui-btn-ghost press text-[14.5px]">Manage store</Link>
              ) : (
                <>
                  <button onClick={toggleFollow} disabled={busy} className={`follow-btn flex-1 h-11 press text-[14.5px] ${isFollowing ? "ui-btn-ghost" : "ui-btn"}`}>
                    <span key={String(isFollowing)} className="follow-swap inline-flex items-center gap-1.5">
                      {isFollowing && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} d="M5 13l4 4L19 7" /></svg>}
                      {isFollowing ? "Following" : "Follow"}
                    </span>
                  </button>
                  <Link href={`/chat?sellerId=${profile.id}`} className="flex-1 h-11 ui-btn-ghost press text-[14.5px]">Message</Link>
                  {store && <Link href={`/store/${store.handle}`} className="flex-1 h-11 ui-btn-ghost press text-[14.5px]">View store</Link>}
                  {me && <button onClick={() => setSafetyMenu("main")} aria-label="More actions" className="w-11 h-11 shrink-0 ui-btn-ghost press text-lg font-bold">···</button>}
                </>
              )}
            </div>
          </div>
        </div>

        <div ref={tabsRef} className="border-t border-gray-200 dark:border-gray-800 max-w-4xl mx-auto mt-2 scroll-mt-4">
          <div role="tablist" className="flex md:justify-center border-b border-gray-200 dark:border-gray-800 overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`flex-1 md:flex-none px-5 py-4 min-h-[52px] text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${tab === t.key ? "border-black dark:border-white" : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-4xl mx-auto">
          {items === undefined || (tabLoading && items.length === 0) ? (
            <LoadingGate><div className="divide-y divide-gray-200 dark:divide-gray-800">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="flex gap-3 px-4 py-4"><div className="skeleton w-10 h-10 rounded-full shrink-0" /><div className="flex-1 space-y-2"><div className="skeleton h-3 w-1/3 rounded" /><div className="skeleton h-3 w-full rounded" /><div className="skeleton h-3 w-2/3 rounded" /></div></div>)}</div></LoadingGate>
          ) : shown.length === 0 ? (
            isOwn && tab === "posts" ? (
              <div className="min-h-[50dvh] flex flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="text-gray-500">{emptyText[tab]}</p>
                <Link href="/create" className="px-8 h-11 inline-flex items-center rounded-full bg-blue-500 text-white font-bold hover:bg-blue-600 active:scale-95 transition">Post</Link>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-12 px-6">{emptyText[tab]}</p>
            )
          ) : (
            <>
            {isOwn && tab === "posts" && (
              <div className="flex justify-center py-4">
                <Link href="/create" className="px-8 h-10 inline-flex items-center rounded-full bg-blue-500 text-white text-[15px] font-bold hover:bg-blue-600 active:scale-95 transition">Post</Link>
              </div>
            )}
            <ProfileTimeline
              key={`${tab}-${shown.length}`}
              items={shown}
              me={me}
              followingIds={myFollowing}
              reposter={tab === "reposts" ? { id: profile.id, username: profile.username, displayName: profile.display_name, avatar: profile.avatar_url } : undefined}
            />
            </>
          )}
        </div>
      </main>

      {safetyMenu === "main" && (
        <AnchoredMenu
          onClose={() => setSafetyMenu((m) => (m === "main" ? null : m))}
          actions={[
            { label: "Share profile", icon: "M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z", onClick: async () => {
              const url = `${window.location.origin}/user/${profile.username}`;
              try { if (navigator.share) { await navigator.share({ url, title: `@${profile.username} on Parrel` }); return; } } catch { return; }
              try { await navigator.clipboard.writeText(url); setSafetyNote("Profile link copied."); } catch { setSafetyNote("Could not copy the link."); }
              setTimeout(() => setSafetyNote(""), 2500);
            } },
            { label: "Copy profile link", icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1", onClick: async () => {
              try { await navigator.clipboard.writeText(`${window.location.origin}/user/${profile.username}`); setSafetyNote("Profile link copied."); } catch { setSafetyNote("Could not copy the link."); }
              setTimeout(() => setSafetyNote(""), 2500);
            } },
            { label: "Report", icon: "M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z", onClick: () => setTimeout(() => setSafetyMenu("report"), 0) },
            { label: "Block", danger: true, icon: "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636", onClick: async () => {
              const { error } = await supabase.rpc("block_user", { p_target: profile.id });
              if (error) { showToast(error.message); return; }
              router.push("/");
            } },
          ]}
        />
      )}
      {safetyMenu === "report" && (
        <ChoiceSheet
          title="Why are you reporting this account?"
          choices={["Spam or fake account", "Harassment or bullying", "Scam or fraud", "Inappropriate content", "Pretending to be someone else"].map((reason) => ({
            label: reason,
            onClick: async () => {
              const { error } = await supabase.from("user_reports").insert({ reporter_id: me.id, reported_user_id: profile.id, reason });
              setSafetyNote(error ? "Could not send the report." : "Thanks. Our team will review this account.");
              setTimeout(() => setSafetyNote(""), 3500);
            },
          }))}
          onClose={() => setSafetyMenu(null)}
        />
      )}
      {safetyNote && <div role="status" className="fixed z-[310] left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 toast-pill text-[var(--app-text)] px-5 min-h-[44px] rounded-full flex items-center text-[13.5px] font-semibold anim-pop">{safetyNote}</div>}
      {listType && (
        <BottomSheet onClose={() => setListType(null)} z={110} className="bg-white dark:bg-[#0A084B] text-gray-900 dark:text-white max-h-[75dvh]" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[448px]">
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
              <h2 className="font-bold text-lg flex-1 text-center capitalize">{listType}</h2>
              <button onClick={() => setListType(null)} aria-label="Close" className="text-gray-500 p-1">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div data-sheet-scroll className="overflow-y-auto overscroll-contain no-scrollbar p-3">
              {listUsers.length === 0 ? (
                <p className="text-center text-gray-500 text-sm py-8">Nobody here yet.</p>
              ) : listUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2 gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar url={u.avatar_url} name={u.username} size={40} userId={u.id} username={u.username} />
                    <Link href={`/user/${u.username}`} onClick={() => setListType(null)} className="min-w-0">
                      <p className="font-semibold text-sm truncate">{u.username}</p>
                      <p className="text-xs text-gray-500 truncate">{u.display_name}</p>
                    </Link>
                  </div>
                  {me && u.id !== me.id && (
                    <button onClick={() => toggleListFollow(u.id, u.username)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold shrink-0 ${myFollowing.includes(u.id) ? "bg-gray-100 dark:bg-gray-800" : "bg-blue-500 text-white hover:bg-blue-600"}`}>
                      {myFollowing.includes(u.id) ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
              ))}
            </div>
        </BottomSheet>
      )}
    </div>
  );
}

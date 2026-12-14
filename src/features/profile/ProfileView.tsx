"use client";
import BottomSheet from "@/components/ui/BottomSheet";
import { showToast } from "@/lib/toast";
import { ProfileSkeleton, AppShellSkeleton, TimelineSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { forgetPerson } from "@/lib/cache";
import { haptics } from "@/lib/haptics";
import { cachedProfile, cacheProfile } from "@/lib/profileCache";
import FollowPill from "@/components/ui/FollowPill";
import CachedImage from "@/components/ui/CachedImage";
import SwipePane from "@/components/ui/SwipePane";
import SuggestToggle from "@/components/ui/SuggestToggle";
import { useOnlineUsers } from "@/lib/presence";
import { shareNative } from "@/lib/share";
import type { Profile, ProfileSummary, StoreSummary, SuggestedProfile } from "@/types/entities";

type TabKey = "posts" | "reposts" | "saved" | "tagged" | "outfits";

// Every section is part of this one page: a section is built the first time it opens and then stays alive (hidden) while you use the others,
// so coming back to it is instant, with no skeleton and no reload. A section that has been away longer than this refreshes quietly.
const TAB_ORDER: TabKey[] = ["posts", "reposts", "saved", "tagged", "outfits"];
const TAB_STALE_MS = 3 * 60 * 1000;

// Quieter glow than the global button shadows, for this page only
const SOFT_ACCENT = "!shadow-[0_4px_10px_-9px_var(--accent)]";
const SOFT_GLASS = "!shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_3px_8px_-8px_rgba(90,0,30,0.4)] dark:!shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]";

const fmt = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : String(n));
const PIN = "M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z";

/** The + on the profile picture: a round button that stretches to the right into an "Add story" pill for a moment when the page opens, then shrinks back. Its left edge never moves. */
function AddStoryPill({ uploading }: { uploading: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // Opens, then folds back: the whole stretch lasts one second
    const a = setTimeout(() => setOpen(true), 250);
    const b = setTimeout(() => setOpen(false), 250 + 1000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <label
      htmlFor="story-upload"
      aria-label="Add story"
      className={`absolute z-20 bottom-1 left-[calc(100%-36px)] h-8 rounded-full overflow-hidden cursor-pointer flex items-center text-white bg-[var(--accent)] shadow-md will-change-[width] transition-[width,transform] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-95 motion-reduce:transition-none ${open ? "w-[112px]" : "w-8"} ${uploading ? "pointer-events-none" : ""}`}
    >
      <span className="w-8 h-8 shrink-0 flex items-center justify-center">
        {uploading ? (
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
        ) : (
          <svg className={`w-4 h-4 transition-transform duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${open ? "rotate-90" : "rotate-0"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} d="M12 5v14M5 12h14" /></svg>
        )}
      </span>
      <span className={`whitespace-nowrap text-[12.5px] font-bold pr-3 transition-[opacity,transform] ease-out ${open ? "opacity-100 translate-x-0 delay-[160ms] duration-300" : "opacity-0 -translate-x-1.5 duration-100"}`}>{uploading ? "Posting..." : "Add story"}</span>
    </label>
  );
}

const SHOP = "M3 9l1.6-5h14.8L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9.5 20v-5h5v5";

/** View store: shows "View store" for a moment when the profile opens, then folds into a shop icon button. The label opens with a grid column, so it always has the room it needs and is never cut off. */
function StorePill({ href }: { href: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setOpen(true), 250);
    const b = setTimeout(() => setOpen(false), 250 + 1400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return (
    <Link
      href={href}
      aria-label="View store"
      className={`ui-btn ${SOFT_ACCENT} !p-0 !gap-0 h-10 shrink-0 inline-flex items-center overflow-hidden active:scale-95 motion-reduce:transition-none`}
    >
      <span className="w-[56px] h-10 shrink-0 flex items-center justify-center">
        <svg className="w-[21px] h-[21px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={SHOP} /></svg>
      </span>
      <span className="grid transition-[grid-template-columns,opacity,margin] duration-[480ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none" style={{ gridTemplateColumns: open ? "1fr" : "0fr", opacity: open ? 1 : 0, marginLeft: open ? -8 : 0 }}>
        <span className="overflow-hidden min-w-0"><span className="block whitespace-nowrap text-[13.5px] font-bold pr-3.5">View store</span></span>
      </span>
    </Link>
  );
}

export interface ProfileViewProps {
  profileId: string;
}

export default function ProfileView({ profileId }: ProfileViewProps) {
  const supabase = createClient();
  const router = useRouter();

  const [me, setMe] = useState<any>(null);
  const [safetyMenu, setSafetyMenu] = useState<null | "main" | "report">(null);
  const [safetyNote, setSafetyNote] = useState("");
  const [profile, setProfile] = useState<Profile | null>(() => cachedProfile(profileId));
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const { hasStory, openStory, refresh: refreshStories } = useStories();
  const [tab, setTab] = useState<TabKey>("posts");
  const [tabPosts, setTabPosts] = useState<Record<string, any[]>>({});
  const loadedAt = useRef<Record<string, number>>({});
  const [opened, setOpened] = useState<Set<TabKey>>(() => new Set<TabKey>(["posts"]));

  useEffect(() => {
    setOpened((prev) => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
  }, [tab]);
  const [listType, setListType] = useState<"followers" | "following" | null>(null);
  const [listUsers, setListUsers] = useState<ProfileSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<"" | "avatar" | "banner" | "story">("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedProfile[] | null>(null);
  const [hiddenSuggestions, setHiddenSuggestions] = useState<string[]>([]);
  const [mutuals, setMutuals] = useState<Record<string, number>>({});
  const online = useOnlineUsers();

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
    // Pinned posts come first (newest pin first), then the rest by date. A post hidden from the profile
    // stays visible to its owner (so it can be unhidden from More options) but not to anyone else.
    const visiblePosts = (postsData || []).filter((p: any) => profileId === user.id || !p.hide_from_profile);
    const ordered = [...visiblePosts].sort((a: any, b: any) => (b.pinned_at ? 1 : 0) - (a.pinned_at ? 1 : 0) || (a.pinned_at && b.pinned_at ? (a.pinned_at < b.pinned_at ? 1 : -1) : 0));
    setPosts(ordered);

    const [{ data: storeData }, following] = await Promise.all([
      supabase.from("stores").select("*").eq("owner_id", profileId).maybeSingle(),
      getFollowingIds(supabase, user.id),
    ]);
    setStore(storeData);
    setMyFollowing(following);
    setIsFollowing(following.includes(profileId));
    await loadCounts();
    setReady(true);
  }, [profileId, router, supabase, loadCounts]);

  // Pinning a post from its menu re-sorts this profile
  useEffect(() => {
    const again = () => { loadAll(); };
    window.addEventListener("parrel:post-pinned", again);
    return () => window.removeEventListener("parrel:post-pinned", again);
  }, [loadAll]);

  // The "···" glass button on the banner (drawn by the Navbar) opens this menu on someone else's profile
  useEffect(() => {
    if (isOwn || !me) return;
    const open = () => setSafetyMenu("main");
    window.addEventListener("parrel:profile-more", open);
    return () => window.removeEventListener("parrel:profile-more", open);
  }, [isOwn, me]);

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
    loadedAt.current[key] = Date.now();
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
    }
  }, [me, profileId, supabase, posts]);

  // First visit loads the section; a later visit after a few minutes refreshes it in the background while the old list stays on screen
  useEffect(() => {
    if (tab === "posts" || !me) return;
    const at = loadedAt.current[tab];
    if (at === undefined || Date.now() - at > TAB_STALE_MS) loadTab(tab);
  }, [tab, me, loadTab]);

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

  // Suggested accounts: a random mix of friends of friends, accounts your friends follow, people in your location and popular accounts
  const loadSuggestions = async () => {
    if (!me) return;
    try {
      const { data, error: rpcErr } = await supabase.rpc("suggested_accounts", { p_limit: 16 });
      if (rpcErr) throw rpcErr;
      const list = (data || [])
        .filter((r: any) => r.s_id !== profileId && !myFollowing.includes(r.s_id))
        .slice(0, 12)
        .map((r: any) => ({ id: r.s_id, username: r.s_username, display_name: r.s_display_name, avatar_url: r.s_avatar_url, reason: r.s_reason }));
      setSuggestions(list);
      // Mutual count: people you follow who follow them
      if (list.length && myFollowing.length) {
        const { data: rows } = await supabase.from("follows").select("follower_id, following_id").in("following_id", list.map((u: any) => u.id)).in("follower_id", myFollowing.slice(0, 300));
        const m: Record<string, number> = {};
        (rows || []).forEach((r: any) => { m[r.following_id] = (m[r.following_id] || 0) + 1; });
        setMutuals(m);
      }
    } catch (err) {
      console.error(err);
      setSuggestions([]);
    }
  };
  const toggleSuggest = () => {
    haptics.select();
    setSuggestOpen((v) => !v);
    if (suggestions === null) loadSuggestions();
  };
  const quickFollow = async (targetId: string) => {
    if (!me || targetId === me.id) return;
    haptics.select();
    const was = myFollowing.includes(targetId);
    setMyFollowing((prev) => (was ? prev.filter((id) => id !== targetId) : [...prev, targetId]));
    try { await setFollow(supabase, me.id, targetId, !was); }
    catch (err) {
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
  const postItems = useMemo(() => posts.map((p) => ({ kind: "post", post: p })), [posts]);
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

  if (!ready) return <AppShellSkeleton topBar={false}><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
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
        <div className="md:hidden absolute z-[60] left-3" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)" }}>
          <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} aria-label="Back" className="glass-circle">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
          </button>
        </div>
      )}
      <main className="flex-1 min-w-0 pb-24 md:pb-8 overflow-x-clip">
        <div className="relative">
          <div className="relative h-[calc(11.5rem+env(safe-area-inset-top,0px))] md:h-60 w-full bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 overflow-hidden">
            {profile.banner_url && <CachedImage src={profile.banner_url} alt="" priority className="w-full h-full object-cover" />}
            {/* Soft shades: top keeps the status bar and glass buttons readable, bottom keeps the name readable on any banner */}
            <span aria-hidden className="md:hidden absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent pointer-events-none" />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

            {/* The picture sits on the bottom edge of the banner, with the names beside it */}
            <div className="absolute inset-x-0 bottom-0">
              <div className="max-w-4xl mx-auto px-4 md:px-8 flex items-end gap-2">
                <div className="relative shrink-0">
                  <button onClick={() => profileHasStory && openStory(profileId)} className={profileHasStory ? "cursor-pointer" : "cursor-default"} aria-label="View story">
                    <div className="rounded-full bg-[var(--app-bg)]">
                      <Avatar url={profile.avatar_url} name={profile.username} size={profileHasStory ? 112 : 120} ring={profileHasStory} className="text-4xl" />
                    </div>
                  </button>
                  {isOwn && (
                    <>
                      <input type="file" accept="image/*,video/*" className="hidden" id="story-upload" onChange={addStory} />
                      <AddStoryPill uploading={uploading === "story"} />
                    </>
                  )}
                </div>
                <div className="min-w-0 flex-1 pb-4 flex items-center gap-3">
                  <div className="min-w-0 text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]">
                    <h1 className="text-[22px] md:text-[26px] leading-tight font-bold truncate">{profile.display_name}</h1>
                    <p className="text-[14px] md:text-[15px] leading-tight text-white/80 truncate">@{profile.username}</p>
                  </div>
                  <button onClick={openOutfits} aria-pressed={tab === "outfits"} className={`glass-pill ${SOFT_GLASS} !h-9 !px-4 shrink-0 !text-[var(--app-text)] ${tab === "outfits" ? "ring-1 ring-[var(--accent)]" : ""}`}>Outfits</button>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto px-4 md:px-8 pt-3">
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

            {/* Followers, Following, Posts (each only if switched on), then Outfits, all on one row */}
            <div className="flex items-center gap-x-4 mb-4 text-sm">
              {showFollowers && <button onClick={() => openList("followers")} className="flex gap-1 py-2 hover:opacity-70 whitespace-nowrap shrink-0"><span className="font-bold">{fmt(counts.followers)}</span><span className="text-gray-500 dark:text-gray-400">Followers</span></button>}
              {showFollowing && <button onClick={() => openList("following")} className="flex gap-1 py-2 hover:opacity-70 whitespace-nowrap shrink-0"><span className="font-bold">{fmt(counts.following)}</span><span className="text-gray-500 dark:text-gray-400">Following</span></button>}
              {showPosts && <div className="flex gap-1 py-2 whitespace-nowrap shrink-0"><span className="font-bold">{fmt(postCount)}</span><span className="text-gray-500 dark:text-gray-400">Posts</span></div>}
            </div>

            <div className={`flex items-center gap-1.5 mb-3 ${isOwn ? "flex-wrap" : ""}`}>
              {isOwn ? (
                store && <Link href="/dashboard" className={`ui-btn ${SOFT_ACCENT} h-10 px-4 text-sm press`}>Manage store</Link>
              ) : (
                <>
                  <FollowPill on={isFollowing} busy={busy} onClick={toggleFollow} />
                  {store && <StorePill href={`/store/${store.handle}`} />}
                  <Link href={`/chat?sellerId=${profile.id}`} className={`glass-pill ${SOFT_GLASS} !px-2.5 !text-[13.5px] !text-[var(--app-text)]`}>Message</Link>
                  {me && <SuggestToggle open={suggestOpen} onClick={toggleSuggest} label={suggestOpen ? "Hide suggested accounts" : "Show suggested accounts"} className={SOFT_GLASS} />}
                </>
              )}
            </div>

            {/* Suggested accounts drop down */}
            {!isOwn && me && (
              <div aria-hidden={!suggestOpen} className={`grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${suggestOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"}`}>
                <div className="overflow-hidden min-h-0">
                  <p className="text-[15px] font-bold mt-1 mb-2.5">Suggested accounts</p>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0 pb-3">
                    {suggestions === null ? (
                      Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton shrink-0 w-[140px] h-[172px] rounded-[22px]" />)
                    ) : suggestions.filter((u) => !hiddenSuggestions.includes(u.id)).length === 0 ? (
                      <p className="text-sm text-gray-500 dark:text-gray-400 py-4">No suggestions yet. Follow more people and they will show up here.</p>
                    ) : suggestions.filter((u) => !hiddenSuggestions.includes(u.id)).map((u) => (
                      <div key={u.id} className="snap-start shrink-0 w-[140px] h-[172px] rounded-[22px] ui-glass px-2.5 pt-2 pb-2 flex flex-col items-center relative">
                        <button onClick={() => setHiddenSuggestions((h) => [...h, u.id])} aria-label="Dismiss" className="absolute top-1.5 right-1.5 z-10 w-6 h-6 flex items-center justify-center text-gray-500 dark:text-gray-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        <div className="relative">
                          <Avatar url={u.avatar_url} name={u.username} size={80} userId={u.id} username={u.username} className="text-3xl" />
                          {online.has(u.id) && <span aria-label="Active now" className="absolute bottom-0.5 right-0.5 w-[18px] h-[18px] rounded-full bg-emerald-500 border-[3px] border-[var(--card-bg,var(--app-bg))]" />}
                        </div>
                        <p className="mt-1 w-full text-center text-[13.5px] leading-[18px] font-bold truncate">{u.display_name || u.username}</p>
                        <p className="w-full text-center text-[12px] leading-4 text-gray-500 dark:text-gray-400 truncate mb-1.5">{(mutuals[u.id] || 0) > 0 ? `${mutuals[u.id]} mutual` : "Suggested"}{online.has(u.id) ? " · Active" : ""}</p>
                        <div className="w-full flex justify-center mt-auto"><FollowPill block on={myFollowing.includes(u.id)} onClick={() => quickFollow(u.id)} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="mb-2" />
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

        <SwipePane index={Math.max(0, tabs.findIndex((x) => x.key === tab))} count={tabs.length} onIndex={(i) => setTab(tabs[i].key as TabKey)} className="max-w-4xl mx-auto min-h-[50dvh]">
          {TAB_ORDER.filter((k) => opened.has(k)).map((k) => {
            const list: any[] | undefined = k === "posts" ? postItems : tabPosts[k];
            return (
              <div key={k} hidden={tab !== k}>
                {list === undefined ? (
                  <TimelineSkeleton posts={2} />
                ) : list.length === 0 ? (
                  isOwn && k === "posts" ? (
                    <div className="min-h-[50dvh] flex flex-col items-center justify-center gap-4 px-6 text-center">
                      <p className="text-gray-500">{emptyText[k]}</p>
                      <Link href="/create" className="px-8 h-11 inline-flex items-center rounded-full bg-blue-500 text-white font-bold hover:bg-blue-600 active:scale-95 transition">Post</Link>
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-12 px-6">{emptyText[k]}</p>
                  )
                ) : (
                  <>
                    {isOwn && k === "posts" && (
                      <div className="flex justify-center py-4">
                        <Link href="/create" className="px-8 h-10 inline-flex items-center rounded-full bg-blue-500 text-white text-[15px] font-bold hover:bg-blue-600 active:scale-95 transition">Post</Link>
                      </div>
                    )}
                    <ProfileTimeline
                      items={list}
                      me={me}
                      followingIds={myFollowing}
                      reposter={k === "reposts" ? { id: profile.id, username: profile.username, displayName: profile.display_name ?? undefined, avatar: profile.avatar_url } : undefined}
                    />
                  </>
                )}
              </div>
            );
          })}
        </SwipePane>
      </main>

      {safetyMenu === "main" && (
        <AnchoredMenu
          onClose={() => setSafetyMenu((m) => (m === "main" ? null : m))}
          actions={[
            { label: "Share profile", icon: "M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z", onClick: async () => {
              const url = `${window.location.origin}/user/${profile.username}`;
              if ((await shareNative({ url, title: `@${profile.username} on Parrel` })) !== "unsupported") return;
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
              forgetPerson(profile.id);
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
                    <FollowPill size="sm" on={myFollowing.includes(u.id)} onClick={() => toggleListFollow(u.id, u.username)} />
                  )}
                </div>
              ))}
            </div>
        </BottomSheet>
      )}
    </div>
  );
}

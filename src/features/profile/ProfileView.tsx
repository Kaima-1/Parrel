"use client";
import BottomSheet from "@/components/ui/BottomSheet";
import LoadingGate from "@/components/ui/LoadingGate";
import { ProfileSkeleton, AppShellSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import { PostThumb, ProductThumb } from "@/features/profile/PostThumb";
import { useStories } from "@/components/providers/StoriesProvider";
import ProfileFeed from "@/features/profile/ProfileFeed";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import { getFollowingIds, getPostCounts, PostCounts, setFollow, uploadMedia } from "@/lib/social";

type TabKey = "posts" | "reposts" | "saved" | "tagged";
const isMedia = (p: any) => !!(p?.image_urls?.length || p?.image_url);

// One profile screen for both /profile (yours) and /user/[username] (anyone else), so they always match.
export default function ProfileView({ profileId }: { profileId: string }) {
  const supabase = createClient();
  const router = useRouter();

  const [me, setMe] = useState<any>(null);
  const [safetyMenu, setSafetyMenu] = useState<null | "main" | "report">(null);
  const [safetyNote, setSafetyNote] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const { hasStory, openStory, refresh: refreshStories } = useStories();
  const [tab, setTab] = useState<TabKey>("posts");
  const [tabPosts, setTabPosts] = useState<Record<string, any[]>>({});
  const [tabLoading, setTabLoading] = useState(false);
  const [counts_, setCounts_] = useState<Record<string, PostCounts>>({});
  const [feed, setFeed] = useState<{ tab: TabKey; startId: string } | null>(null);
  const [listType, setListType] = useState<"followers" | "following" | null>(null);
  const [listUsers, setListUsers] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<"" | "avatar" | "banner" | "story">("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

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
    if (!profileData) return setReady(true);

    const { data: postsData } = await supabase
      .from("posts")
      .select("*, profiles ( display_name, username, avatar_url )")
      .eq("user_id", profileId)
      .order("created_at", { ascending: false });
    setPosts(postsData || []);
    getPostCounts(supabase, (postsData || []).map((p: any) => p.id)).then((c) => setCounts_((prev) => ({ ...prev, ...c })));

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

  useEffect(() => { loadAll(); }, [loadAll]);

  const toggleFollow = async () => {
    if (!me || isOwn || busy) return;
    setBusy(true);
    const was = isFollowing;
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

  const changeAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !isOwn) return;
    setUploading("avatar");
    setError("");
    try {
      const url = await uploadMedia(supabase, me.id, file, "avatar");
      const { error: upErr } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", me.id);
      if (upErr) throw upErr;
      setProfile((p: any) => ({ ...p, avatar_url: url }));
    } catch (err) {
      console.error(err);
      setError("Could not update your profile picture.");
    } finally {
      setUploading("");
    }
  };

  // Reposts, Saved and Tagged load on demand. Every item renders as a thumbnail.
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
      } else {
        const [postSaves, productSaves] = await Promise.all([
          supabase.from("saves").select(`created_at, ${embed}`).eq("user_id", me.id).order("created_at", { ascending: false }),
          supabase.from("product_saves").select("created_at, product:products ( *, stores ( name, handle ) )").eq("user_id", me.id).order("created_at", { ascending: false }),
        ]);
        if (postSaves.error) throw postSaves.error;
        items = [
          ...(postSaves.data || []).filter(pick).map((r: any) => ({ kind: "post", post: pick(r), at: r.created_at })),
          ...((productSaves.data || []) as any[]).filter((r) => r.product).map((r) => ({ kind: "product", product: Array.isArray(r.product) ? r.product[0] : r.product, at: r.created_at })),
        ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
      }
      setTabPosts((prev) => ({ ...prev, [key]: items }));
      getPostCounts(supabase, items.filter((i) => i.kind === "post").map((i) => i.post.id)).then((c) => setCounts_((prev) => ({ ...prev, ...c })));
    } catch (err) {
      console.error(err);
      setTabPosts((prev) => ({ ...prev, [key]: [] }));
    } finally {
      setTabLoading(false);
    }
  }, [me, profileId, supabase]);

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

  const toggleListFollow = async (targetId: string) => {
    if (!me || targetId === me.id) return;
    const was = myFollowing.includes(targetId);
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
  // Photos, videos and text posts all live in one grid. Text posts show a dark "no image" tile.
  const items: any[] = tab === "posts" ? posts.map((p) => ({ kind: "post", post: p })) : tabPosts[tab];
  const shown = items || [];
  const postCount = posts.length;
  const emptyText: Record<TabKey, string> = {
    posts: "No posts yet.",
    reposts: "No reposts yet.",
    saved: "Nothing saved yet. Tap the bookmark on a post or the menu on a product.",
    tagged: "No tagged posts yet.",
  };

  if (!ready) return <AppShellSkeleton><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
  if (!profile) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100">
        <Navbar />
        <main className="flex-1 p-10 text-center text-gray-500">User not found.</main>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors overflow-x-clip">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="relative">
          <div className="relative h-40 md:h-56 w-full bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 overflow-hidden">
            {profile.banner_url && <img src={profile.banner_url} alt="" className="w-full h-full object-cover" />}
          </div>

          {/* Settings: top right, mobile only, own profile only */}
          {isOwn && (
            <Link href="/settings" aria-label="Settings" className="md:hidden absolute top-4 right-4 p-2 bg-black/50 backdrop-blur-md rounded-full text-white z-10 hover:bg-black/70 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </Link>
          )}

          <div className="max-w-4xl mx-auto px-4 md:px-8">
            <div className="relative -mt-14 md:-mt-16 mb-4 flex justify-between items-end">
              <div className="relative">
                <button onClick={() => profileHasStory && openStory(profileId)} className={profileHasStory ? "cursor-pointer" : "cursor-default"} aria-label="View story">
                  <div className="rounded-full border-4 border-gray-50 dark:border-black bg-gray-50 dark:bg-black">
                    <Avatar url={profile.avatar_url} name={profile.username} size={profileHasStory ? 104 : 112} ring={profileHasStory} className="text-4xl" />
                  </div>
                </button>
                {isOwn && (
                  <>
                    <input type="file" accept="image/*" className="hidden" id="avatar-upload" onChange={changeAvatar} />
                    <label htmlFor="avatar-upload" aria-label="Change profile picture" className="absolute bottom-1 right-1 p-2 bg-blue-600 text-white rounded-full cursor-pointer hover:bg-blue-700 transition-colors shadow-md">
                      {uploading === "avatar" ? (
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      )}
                    </label>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mb-2 justify-end">
                {isOwn ? (
                  <>
                    <Link href="/profile/edit" className="px-5 py-2 bg-black dark:bg-white text-white dark:text-black text-sm font-semibold rounded-full hover:opacity-80 transition-opacity">Edit Profile</Link>
                    <input type="file" accept="image/*,video/*" className="hidden" id="story-upload" onChange={addStory} />
                    <label htmlFor="story-upload" className="px-5 py-2 bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-sm font-semibold rounded-full cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors">
                      {uploading === "story" ? "Posting..." : "Add Story"}
                    </label>
                  </>
                ) : (
                  store && (
                    <Link href={`/store/${store.handle}`} className="px-5 py-2 bg-black dark:bg-white text-white dark:text-black text-sm font-semibold rounded-full hover:opacity-80 transition-opacity">View Store</Link>
                  )
                )}
              </div>
            </div>

            {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

            <div className="mb-5">
              <h1 className="text-2xl font-bold">{profile.display_name}</h1>
              <p className="text-gray-500 dark:text-gray-400 mb-3">@{profile.username}</p>
              <p className="text-gray-800 dark:text-gray-200 max-w-lg whitespace-pre-wrap break-words">{profile.bio || "No bio yet."}</p>
            </div>

            <div className="flex gap-6 mb-5 text-sm">
              <div className="flex gap-1"><span className="font-bold">{postCount}</span><span className="text-gray-500 dark:text-gray-400">Posts</span></div>
              <button onClick={() => openList("followers")} className="flex gap-1 hover:opacity-70"><span className="font-bold">{counts.followers}</span><span className="text-gray-500 dark:text-gray-400">Followers</span></button>
              <button onClick={() => openList("following")} className="flex gap-1 hover:opacity-70"><span className="font-bold">{counts.following}</span><span className="text-gray-500 dark:text-gray-400">Following</span></button>
            </div>

            <div className="flex flex-wrap gap-3 mb-5">
              {isOwn ? (
                store && (
                  <Link href={`/store/${store.handle}`} className="inline-block bg-gray-100 dark:bg-[#16181C] px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors border border-gray-200 dark:border-gray-800">View Public Store</Link>
                )
              ) : (
                <>
                  <button onClick={toggleFollow} disabled={busy} className={`px-8 py-2 text-sm font-semibold rounded-xl transition-colors ${isFollowing ? "bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800" : "bg-blue-600 text-white hover:bg-blue-700"}`}>
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                  <Link href={`/chat?sellerId=${profile.id}`} className="px-8 py-2 bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-sm font-semibold rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors">Message</Link>
                  {me && <button onClick={() => setSafetyMenu("main")} aria-label="More actions" className="w-10 py-2 bg-gray-100 dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 text-sm font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors">···</button>}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 max-w-4xl mx-auto mt-2">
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
            <LoadingGate><div className="grid grid-cols-3 gap-px">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="skeleton aspect-[3/4] rounded-none" />)}</div></LoadingGate>
          ) : shown.length === 0 ? (
            <p className="text-gray-500 text-center py-12 px-6">{emptyText[tab]}</p>
          ) : (
            <div className="grid grid-cols-3 gap-px bg-gray-200 dark:bg-gray-900">
              {shown.map((item, i) => {
                if (item.kind === "product") return <ProductThumb key={`p-${item.product.id}`} product={item.product} />;
                return <PostThumb key={`${tab}-${item.post.id}-${i}`} post={item.post} counts={counts_[item.post.id]} caption={tab === "reposts" ? item.caption : null} onOpen={() => setFeed({ tab, startId: item.post.id })} />;
              })}
            </div>
          )}
        </div>
      </main>

      {feed && items && (
        <ProfileFeed
          title={tabs.find((t) => t.key === feed.tab)?.label || "Posts"}
          items={shown.filter((i) => i.kind === "post").map((i) => ({ post: i.post, caption: feed.tab === "reposts" ? i.caption : null, at: i.at }))}
          startId={feed.startId}
          me={me}
          followingIds={myFollowing}
          reposterName={feed.tab === "reposts" ? profile.username : undefined}
          reposterDisplay={profile.display_name}
          reposterId={profile.id}
          reposterAvatar={profile.avatar_url}
          onClose={() => setFeed(null)}
        />
      )}

      {safetyMenu === "main" && (
        <ChoiceSheet
          title={`@${profile.username}`}
          choices={[
            { label: "Report", onClick: () => setTimeout(() => setSafetyMenu("report"), 0) },
            { label: "Block", danger: true, hint: "They can no longer follow, message or comment on your posts", onClick: async () => {
              const { error } = await supabase.rpc("block_user", { p_target: profile.id });
              if (error) { window.alert(error.message); return; }
              router.push("/");
            } },
          ]}
          onClose={() => setSafetyMenu((m) => (m === "main" ? null : m))}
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
      {safetyNote && <div role="status" className="fixed z-[310] left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 bg-gray-900 dark:bg-white text-white dark:text-black px-5 h-12 rounded-full flex items-center text-sm font-medium shadow-2xl">{safetyNote}</div>}
      {listType && (
        <BottomSheet onClose={() => setListType(null)} z={110} className="bg-white dark:bg-[#16181C] text-gray-900 dark:text-white max-h-[75dvh]" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[448px]">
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
                    <button onClick={() => toggleListFollow(u.id)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold shrink-0 ${myFollowing.includes(u.id) ? "bg-gray-100 dark:bg-gray-800" : "bg-blue-500 text-white hover:bg-blue-600"}`}>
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

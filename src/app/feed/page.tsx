"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { getCache, setCache } from "@/lib/cache";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import Navbar from "@/components/layout/Navbar";
import PostCard from "@/features/feed/components/PostCard";
import LoadingGate from "@/components/ui/LoadingGate";
import { FeedSkeleton } from "@/components/ui/PageSkeletons";
import { getFollowingIds, hydratePosts } from "@/lib/social";
import { useScrollRestore } from "@/hooks/useScrollRestore";
import PullToRefresh from "@/components/ui/PullToRefresh";

const PAGE = 12;
interface FeedCache { posts: any[]; followingIds: string[]; hasMore: boolean }

export default function FeedPage() {
  // The last feed is remembered, so coming back to Home shows it instantly while fresh posts load quietly
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  useIsoLayoutEffect(() => {
    const c = getCache<FeedCache>("feed");
    if (c) { setPosts(c.posts); setHasMore(c.hasMore); setFollowingIds(c.followingIds); setLoading(false); }
  }, []);
  useScrollRestore("feed", !loading);
  const postsRef = useRef(posts);
  postsRef.current = posts;
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const supabase = createClient();

  // Loads posts from `from` up to `count` of them, hides the ones this person hid, and adds likes, comments and saves
  const load = useCallback(async (uid: string | undefined, from: number, count: number) => {
    const { data: postsData, error } = await supabase
      .from("posts")
      .select("*, profiles ( display_name, username, avatar_url )")
      .order("created_at", { ascending: false })
      .range(from, from + count - 1);
    if (error) console.error(error);

    let visible = postsData || [];
    let following: string[] | null = null;
    if (uid) {
      const [{ data: hidden }, ids] = await Promise.all([
        supabase.from("hidden_posts").select("post_id").eq("user_id", uid),
        getFollowingIds(supabase, uid),
      ]);
      const hiddenIds = new Set((hidden || []).map((h: any) => h.post_id));
      visible = visible.filter((p: any) => !hiddenIds.has(p.id));
      following = ids;
    }
    return { posts: await hydratePosts(supabase, visible), more: (postsData || []).length === count, following };
  }, [supabase]);

  const refresh = useCallback(async (uid?: string) => {
    const id = uid ?? user?.id;
    // Refreshing keeps as many posts on screen as were already loaded
    const count = Math.max(PAGE, postsRef.current.length);
    const r = await load(id, 0, count);
    setPosts(r.posts);
    setHasMore(r.more);
    if (r.following) setFollowingIds(r.following);
    setLoading(false);
    setCache("feed", { posts: r.posts, hasMore: r.more, followingIds: r.following ?? [] });
  }, [load, user?.id]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (user) setUser(user);
      await refresh(user?.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onCreated = () => refresh();
    window.addEventListener("parrel:post-created", onCreated);
    return () => window.removeEventListener("parrel:post-created", onCreated);
  }, [refresh]);

  // More posts load as you near the end of the feed
  const loadMore = useCallback(async () => {
    if (busy.current || !hasMore) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const r = await load(user?.id, postsRef.current.length, PAGE);
      setPosts((prev) => {
        const have = new Set(prev.map((p) => p.id));
        const next = [...prev, ...r.posts.filter((p) => !have.has(p.id))];
        setCache("feed", { posts: next, hasMore: r.more, followingIds });
        return next;
      });
      setHasMore(r.more);
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [hasMore, load, user?.id, followingIds]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) loadMore(); }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadMore, posts.length]);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors overflow-x-clip">
      <PullToRefresh onRefresh={() => refresh()} />
      <Navbar />
      <main className="flex-1 min-w-0 flex justify-center p-0 md:py-8 pb-24 md:pb-8">
        <div className="w-full max-w-[560px]">
          {loading ? (
            <LoadingGate><FeedSkeleton posts={2} /></LoadingGate>
          ) : posts.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No posts yet. Be the first to post!</p>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} currentUser={user} onUpdate={() => refresh()} followingIds={followingIds} />
            ))
          )}
          {hasMore && <div ref={sentinel} className="h-10" aria-hidden />}
          {loadingMore && <div className="py-4 flex justify-center"><div className="skeleton h-6 w-28 rounded-full" /></div>}
        </div>
      </main>
    </div>
  );
}

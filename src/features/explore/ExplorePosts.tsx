"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { getFollowingIds, hydratePosts } from "@/lib/social";
import PostCard from "@/features/feed/components/PostCard";
import { TimelineSkeleton } from "@/components/ui/PageSkeletons";

export type PostTab = "trending" | "latest" | "following";

let kept: { key: string; me: any; following: string[]; full: any[] } | null = null;

// Hot score: engagement counts for more than raw age, but newer posts still rise
const hot = (p: any) => {
  const engagement = (p.likes?.length || 0) + 2 * (p.reposts?.length || 0) + 3 * (p.comments?.length || 0) + 1;
  const hours = Math.max(0, (Date.now() - new Date(p.created_at).getTime()) / 36e5);
  return engagement / Math.pow(hours + 2, 1.3);
};

/** Explore posts look exactly like the home feed: full post cards, no thumbnails, no text/media split. */
export default function ExplorePosts({ posts, tab, emptyText }: { posts: any[]; tab: PostTab; emptyText: string }) {
  const supabase = useMemo(() => createClient(), []);
  const key = posts.map((p) => p.id).join(",");
  // Trending, Latest and Following share the same posts, so what was prepared for one page is kept: the next page opens at once
  // (no skeleton, nothing to wait for) and the list refreshes quietly behind it.
  const hit = kept && kept.key === key ? kept : null;
  const [me, setMe] = useState<any>(hit?.me ?? null);
  const [following, setFollowing] = useState<string[]>(hit?.following ?? []);
  const [full, setFull] = useState<any[]>(hit?.full ?? []);
  const [loading, setLoading] = useState(!hit);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    const ids = user ? await getFollowingIds(supabase, user.id) : [];
    const hydrated = await hydratePosts(supabase, posts);
    setMe(user);
    setFollowing(ids);
    setFull(hydrated);
    setLoading(false);
    kept = { key, me: user, following: ids, full: hydrated };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, key]);

  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => {
    if (tab === "trending") return [...full].sort((a, b) => hot(b) - hot(a));
    const byDate = [...full].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    if (tab === "following") return byDate.filter((p) => following.includes(p.user_id) || p.user_id === me?.id);
    return byDate;
  }, [full, tab, following, me]);

  if (loading) return <div className="-mx-4 md:mx-0"><TimelineSkeleton posts={2} /></div>;
  if (list.length === 0) return <p className="text-gray-500 text-center py-14 px-6">{tab === "following" ? "Posts from people you follow show up here." : emptyText}</p>;

  return (
    <div className="-mx-4 md:mx-0">
      {list.map((p) => <PostCard key={p.id} post={p} currentUser={me} onUpdate={load} followingIds={following} />)}
    </div>
  );
}

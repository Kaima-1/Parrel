"use client";
import LoadingGate from "@/components/ui/LoadingGate";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { getFollowingIds, hydratePosts } from "@/lib/social";
import PostCard from "@/features/feed/components/PostCard";
import { FeedSkeleton } from "@/components/ui/PageSkeletons";

export type PostTab = "trending" | "latest" | "following";

// Hot score: engagement counts for more than raw age, but newer posts still rise
const hot = (p: any) => {
  const engagement = (p.likes?.length || 0) + 2 * (p.reposts?.length || 0) + 3 * (p.comments?.length || 0) + 1;
  const hours = Math.max(0, (Date.now() - new Date(p.created_at).getTime()) / 36e5);
  return engagement / Math.pow(hours + 2, 1.3);
};

/** Explore posts look exactly like the home feed: full post cards, no thumbnails, no text/media split. */
export default function ExplorePosts({ posts, tab, emptyText }: { posts: any[]; tab: PostTab; emptyText: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [me, setMe] = useState<any>(null);
  const [following, setFollowing] = useState<string[]>([]);
  const [full, setFull] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const key = posts.map((p) => p.id).join(",");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    setMe(user);
    if (user) setFollowing(await getFollowingIds(supabase, user.id));
    setFull(await hydratePosts(supabase, posts));
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, key]);

  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => {
    if (tab === "trending") return [...full].sort((a, b) => hot(b) - hot(a));
    const byDate = [...full].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    if (tab === "following") return byDate.filter((p) => following.includes(p.user_id) || p.user_id === me?.id);
    return byDate;
  }, [full, tab, following, me]);

  if (loading) return <LoadingGate><FeedSkeleton posts={2} /></LoadingGate>;
  if (list.length === 0) return <p className="text-gray-500 text-center py-14 px-6">{tab === "following" ? "Posts from people you follow show up here." : emptyText}</p>;

  return (
    <div className="-mx-4 md:mx-0">
      {list.map((p) => <PostCard key={p.id} post={p} currentUser={me} onUpdate={load} followingIds={following} />)}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import PostCard from "@/features/feed/components/PostCard";
import { getFollowingIds, hydratePosts } from "@/lib/social";

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  const supabase = createClient();

  const fetchPosts = useCallback(async (userId?: string) => {
    const uid = userId ?? user?.id;
    const { data: postsData, error } = await supabase
      .from("posts")
      .select("*, profiles ( display_name, username, avatar_url )")
      .order("created_at", { ascending: false });
    if (error) console.error(error);

    let visible = postsData || [];
    if (uid) {
      const [{ data: hidden }, following] = await Promise.all([
        supabase.from("hidden_posts").select("post_id").eq("user_id", uid),
        getFollowingIds(supabase, uid),
      ]);
      const hiddenIds = new Set((hidden || []).map((h: any) => h.post_id));
      visible = visible.filter((p: any) => !hiddenIds.has(p.id));
      setFollowingIds(following);
    }
    setPosts(await hydratePosts(supabase, visible));
    setLoading(false);
  }, [supabase, user?.id]);

  useEffect(() => {
    setMounted(true);
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUser(user);
      await fetchPosts(user?.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refresh = () => fetchPosts();
    window.addEventListener("stylesphere:post-created", refresh);
    return () => window.removeEventListener("stylesphere:post-created", refresh);
  }, [fetchPosts]);

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100 transition-colors overflow-x-hidden">
      <Navbar />
      <main className="flex-1 min-w-0 flex justify-center p-0 md:py-8 pb-24 md:pb-8">
        <div className="space-y-0 md:space-y-6 w-full max-w-[600px]">
          {loading ? (
            <p className="text-gray-500 text-center py-8">Loading...</p>
          ) : posts.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No posts yet. Be the first to post!</p>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} currentUser={user} onUpdate={() => fetchPosts()} followingIds={followingIds} />
            ))
          )}
        </div>
      </main>
    </div>
  );
}

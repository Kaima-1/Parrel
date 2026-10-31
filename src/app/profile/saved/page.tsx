"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import PostCard from "@/features/feed/components/PostCard";
import { useRouter } from "next/navigation";

export default function SavedPostsPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const fetchSavedPosts = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");
    setUser(user);

    // Fetch user's saves, then join the posts and profiles
    const { data: savesData, error } = await supabase
      .from("saves")
      .select(`
        post_id,
        posts (
          *,
          profiles ( display_name, username )
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (savesData && savesData.length > 0) {
      const postIds = savesData.map(s => s.post_id);
      
      // Fetch related data for the posts
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name, username )`).in("post_id", postIds);
      const { data: allSavesData } = await supabase.from("saves").select("*").in("post_id", postIds);

      const fullPosts = savesData.map((save: any) => {
        const post = save.posts;
        return {
          ...post,
          likes: likesData?.filter(l => l.post_id === post.id) || [],
          comments: commentsData?.filter(c => c.post_id === post.id) || [],
          saves: allSavesData?.filter(s => s.post_id === post.id) || []
        };
      });
      setPosts(fullPosts);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSavedPosts();
  }, [supabase]);

  if (loading) return <div className="p-8 text-center text-gray-500">Loading saved posts...</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8 max-w-2xl mx-auto w-full">
        
        <div className="bg-white dark:bg-[#16181C] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[53px] md:top-0 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} className="p-1 active:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-xl font-bold">Saved Posts</h1>
        </div>

        <div className="p-4 md:p-0 md:pt-6 space-y-0 md:space-y-6">
          {posts.length === 0 ? (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
              </div>
              <h2 className="text-lg font-bold mb-2">No saved posts yet</h2>
              <p className="text-gray-500 text-sm mb-6">Save posts to revisit them later. Only you can see what you've saved.</p>
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} currentUser={user} onUpdate={fetchSavedPosts} />
            ))
          )}
        </div>
      </main>
    </div>
  );
}
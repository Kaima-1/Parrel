"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import CreatePost from "@/features/feed/components/CreatePost";
import Navbar from "@/components/layout/Navbar";
import PostCard from "@/features/feed/components/PostCard";

export default function Home() {
  const [hasStore, setHasStore] = useState(false);
  const [posts, setPosts] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<any>(null);
  
  const supabase = createClient();

  const fetchPosts = async () => {
    const { data: postsData } = await supabase
      .from("posts")
      .select(`*, profiles ( display_name, username )`)
      .order("created_at", { ascending: false });

    if (postsData) {
      const postIds = postsData.map(p => p.id);
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name, username )`).in("post_id", postIds);

      const postsWithData = postsData.map(post => ({
        ...post,
        likes: likesData?.filter(l => l.post_id === post.id) || [],
        comments: commentsData?.filter(c => c.post_id === post.id) || []
      }));
      setPosts(postsWithData);
    }
  };

  useEffect(() => {
    setMounted(true);
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
        if (storeData) setHasStore(true);
      }
      await fetchPosts();
    };
    init();
  }, [supabase]);

  if (!mounted) return null; 

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />

      <main className="flex-1 p-0 md:p-8 max-w-lg mx-auto w-full pb-24 md:pb-8">
        <div className="flex justify-between items-center p-4 md:p-0 md:mb-6 bg-white dark:bg-black border-b md:border-none border-gray-200 dark:border-gray-800 sticky top-0 md:static z-40">
          <h2 className="text-xl md:text-2xl font-bold">Home Feed</h2>
          {hasStore ? (
            <Link href="/dashboard" className="bg-black dark:bg-white text-white dark:text-black px-4 py-1.5 md:py-2 rounded-full text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">My Store</Link>
          ) : (
            <Link href="/store/create" className="bg-blue-600 text-white px-4 py-1.5 md:py-2 rounded-full text-sm font-medium hover:bg-blue-700 transition-colors">Open a Store</Link>
          )}
        </div>
        
        <div className="p-4 md:p-0">
          <CreatePost onPostCreated={fetchPosts} />
        </div>

        <div className="space-y-0 md:space-y-6">
          {posts.length === 0 ? (
             <p className="text-gray-500 text-center py-8">No posts yet. Be the first to post!</p>
          ) : posts.map((post) => (
            <PostCard key={post.id} post={post} currentUser={user} onUpdate={fetchPosts} />
          ))}
        </div>
      </main>
    </div>
  );
}
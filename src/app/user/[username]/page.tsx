"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import PostCard from "@/features/feed/components/PostCard";

export default function PublicProfilePage() {
  const params = useParams();
  const username = params.username as string;
  
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  const supabase = createClient();

  const fetchPosts = async (profileId: string) => {
    const { data: postsData } = await supabase.from("posts").select(`*, profiles ( display_name, username )`).eq("user_id", profileId).order("created_at", { ascending: false });
    if (postsData) {
      const postIds = postsData.map(p => p.id);
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name, username )`).in("post_id", postIds);
      setPosts(postsData.map(post => ({ ...post, likes: likesData?.filter(l => l.post_id === post.id) || [], comments: commentsData?.filter(c => c.post_id === post.id) || [] })));
    }
  };

  useEffect(() => {
    setMounted(true);
    const fetchData = async () => {
      if (!username) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
      const { data: profileData } = await supabase.from("profiles").select("*").eq("username", username).single();
      if (profileData) {
        setProfile(profileData);
        await fetchPosts(profileData.id);
        const { data: storeData } = await supabase.from("stores").select("*").eq("owner_id", profileData.id).single();
        if (storeData) setStore(storeData);
      }
    };
    fetchData();
  }, [username, supabase]);

  if (!mounted) return null;
  if (!profile) return <div className="p-8 text-center text-gray-500">User not found.</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-0 md:p-8 max-w-lg mx-auto w-full pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#16181C] p-6 md:rounded-xl shadow-sm border-b md:border border-gray-200 dark:border-gray-800 mb-0 md:mb-8 flex flex-col md:flex-row items-center gap-4 transition-colors">
          <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center text-3xl md:text-4xl font-bold uppercase shrink-0 transition-colors">
            {profile.username?.charAt(0) || "U"}
          </div>
          <div className="text-center md:text-left flex-1">
            <h1 className="text-2xl md:text-3xl font-bold">{profile.display_name}</h1>
            <p className="text-gray-500 dark:text-gray-400">@{profile.username}</p>
            <p className="mt-2 text-sm md:text-base text-gray-700 dark:text-gray-300">{profile.bio || "No bio yet."}</p>
          </div>
          {store && (
            <Link href={`/store/${store.handle}`} className="bg-black dark:bg-white text-white dark:text-black px-6 py-2 rounded-full text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">
              View Store
            </Link>
          )}
        </div>
        <div className="px-4 md:px-0 pb-2 pt-4 md:pt-0">
          <h2 className="text-lg font-bold text-gray-700 dark:text-gray-300">Posts</h2>
        </div>
        <div className="space-y-0 md:space-y-6">
          {posts.length === 0 ? (
            <p className="text-gray-500 p-4 text-center">This user hasn't posted anything yet.</p>
          ) : posts.map((post) => (
            <PostCard key={post.id} post={post} currentUser={currentUser} onUpdate={() => fetchPosts(profile.id)} />
          ))}
        </div>
      </main>
    </div>
  );
}
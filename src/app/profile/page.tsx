"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PostCard from "@/features/feed/components/PostCard";

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"posts" | "saved">("posts");
  const [store, setStore] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [loadingSaved, setLoadingSaved] = useState(false);
  
  const router = useRouter();
  const supabase = createClient();

  const fetchPosts = async (userId: string) => {
    const { data: postsData } = await supabase.from("posts").select(`*, profiles ( display_name, username, avatar_url )`).eq("user_id", userId).order("created_at", { ascending: false });
    if (postsData) {
      const postIds = postsData.map(p => p.id);
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name, username )`).in("post_id", postIds);
      const { data: savesData } = await supabase.from("saves").select("*").in("post_id", postIds);
      
      setPosts(postsData.map(post => ({ 
        ...post, 
        likes: likesData?.filter(l => l.post_id === post.id) || [], 
        comments: commentsData?.filter(c => c.post_id === post.id) || [],
        saves: savesData?.filter(s => s.post_id === post.id) || []
      })));
    }
  };

  const fetchSavedPosts = async () => {
    if (!user || savedPosts.length > 0) return; // Don't refetch if already loaded
    setLoadingSaved(true);
    
    const { data: savesData } = await supabase
      .from("saves")
      .select(`post_id, posts ( *, profiles ( display_name, username, avatar_url ) )`)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (savesData && savesData.length > 0) {
      const postIds = savesData.map((s: any) => s.post_id);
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
      setSavedPosts(fullPosts);
    }
    setLoadingSaved(false);
  };

  useEffect(() => {
    setMounted(true);
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      setUser(user);
      const { data: profileData } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (profileData) setProfile(profileData);
      
      await fetchPosts(user.id);
      
      const { data: storeData } = await supabase.from("stores").select("*").eq("owner_id", user.id).single();
      if (storeData) setStore(storeData);
    };
    init();
  }, [router, supabase]);

  const handleTabChange = (tab: "posts" | "saved") => {
    setActiveTab(tab);
    if (tab === "saved") fetchSavedPosts();
  };

  if (!mounted || !profile) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="relative">
          <div className="h-48 md:h-64 w-full bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 object-cover transition-colors"></div>
          
          <Link href="/settings" className="md:hidden absolute top-4 right-4 p-2 bg-black/50 backdrop-blur-md rounded-full text-white z-10 hover:bg-black/70 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </Link>

          <div className="max-w-4xl mx-auto px-4 md:px-8">
            <div className="relative -mt-16 md:-mt-20 mb-4 flex justify-between items-end">
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-gray-50 dark:border-black bg-white dark:bg-[#16181C] flex items-center justify-center text-5xl font-bold text-gray-400 dark:text-gray-500 overflow-hidden shrink-0 shadow-sm transition-colors">
                {profile.avatar_url ? <img src={profile.avatar_url} className="w-full h-full object-cover" /> : profile.username?.charAt(0).toUpperCase()}
              </div>
              <div className="flex gap-2 mb-2">
                <Link href="/profile/edit" className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black text-sm font-semibold rounded-full hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors">
                  Edit Profile
                </Link>
              </div>
            </div>
            
            <div className="mb-6">
              <h1 className="text-2xl font-bold">{profile.display_name}</h1>
              <p className="text-gray-500 dark:text-gray-400 mb-3">@{profile.username}</p>
              <p className="text-gray-800 dark:text-gray-200 max-w-lg">{profile.bio || "No bio yet."}</p>
            </div>
            
            <div className="flex gap-6 mb-6 text-sm">
              <div className="flex gap-1"><span className="font-bold">{posts.length}</span> <span className="text-gray-500 dark:text-gray-400">Posts</span></div>
              <div className="flex gap-1"><span className="font-bold">0</span> <span className="text-gray-500 dark:text-gray-400">Followers</span></div>
              <div className="flex gap-1"><span className="font-bold">0</span> <span className="text-gray-500 dark:text-gray-400">Following</span></div>
            </div>
            
            <div className="flex flex-wrap gap-3 mb-6">
              {store && (
                <Link href={`/store/${store.handle}`} className="inline-block bg-gray-100 dark:bg-[#16181C] text-gray-900 dark:text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors border border-gray-200 dark:border-gray-800">
                  View Public Store
                </Link>
              )}
            </div>
          </div>
        </div>
        
        {/* Tabs */}
        <div className="border-t border-gray-200 dark:border-gray-800 max-w-4xl mx-auto mt-4 transition-colors">
          <div className="flex justify-center border-b border-gray-200 dark:border-gray-800">
             <button 
               onClick={() => handleTabChange("posts")}
               className={`px-8 py-4 border-b-2 font-semibold text-sm transition-colors ${activeTab === "posts" ? "border-black dark:border-white text-black dark:text-white" : "border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-300"}`}
             >
               Posts
             </button>
             <button 
               onClick={() => handleTabChange("saved")}
               className={`px-8 py-4 border-b-2 font-semibold text-sm transition-colors ${activeTab === "saved" ? "border-black dark:border-white text-black dark:text-white" : "border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-300"}`}
             >
               Saved
             </button>
          </div>
        </div>
        
        {/* Content Area */}
        <div className="max-w-lg mx-auto p-0 md:p-8 space-y-0 md:space-y-6">
          {activeTab === "posts" && (
            posts.length === 0 ? (
              <p className="text-gray-500 text-center py-10">You haven't posted anything yet.</p>
            ) : posts.map((post) => (
              <PostCard key={post.id} post={post} currentUser={user} onUpdate={() => fetchPosts(user.id)} />
            ))
          )}

          {activeTab === "saved" && (
            loadingSaved ? (
              <div className="text-center py-10 text-gray-500">Loading saved posts...</div>
            ) : savedPosts.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
                </div>
                <h2 className="text-lg font-bold mb-1">No saved posts yet</h2>
                <p className="text-gray-500 text-sm">Save posts to revisit them later.</p>
              </div>
            ) : savedPosts.map((post) => (
              <PostCard key={post.id} post={post} currentUser={user} onUpdate={() => {
                // If we unsave a post, we need to remove it from the list and refresh regular posts
                setSavedPosts(prev => prev.filter(p => p.id !== post.id));
                fetchPosts(user.id);
              }} />
            ))
          )}
        </div>
      </main>
    </div>
  );
}
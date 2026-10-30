"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CreatePost from "../components/CreatePost";

export default function Home() {
  const [email, setEmail] = useState<string | null>(null);
  const [hasStore, setHasStore] = useState(false);
  const [posts, setPosts] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);

    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email ?? null);
        
        // Check for store
        const { data: storeData } = await supabase
          .from("stores")
          .select("id")
          .eq("owner_id", user.id)
          .single();
        if (storeData) setHasStore(true);
      }

      // Fetch real posts with user profiles
      const { data: postsData, error } = await supabase
        .from("posts")
        .select(`
          id,
          content,
          created_at,
          user_id,
          profiles (
            display_name,
            username
          )
        `)
        .order("created_at", { ascending: false });

      if (postsData) {
        setPosts(postsData);
      }
    };

    fetchData();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  if (!mounted) return null; 

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      {/* Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold mb-8">StyleSphere</h1>
        <nav className="flex flex-col gap-4 flex-1">
          <a href="#" className="font-medium bg-gray-900 text-white px-4 py-2 rounded-md">Home</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Cart</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Search</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Chat</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Me</a>
        </nav>
        
        <div className="mt-auto pt-6 border-b border-gray-200 pb-6 mb-6">
          <p className="text-xs text-gray-400 mb-1">Logged in as</p>
          <p className="text-sm font-medium text-gray-900 truncate">{email}</p>
        </div>
        <button 
          onClick={handleLogout}
          className="text-left text-sm font-medium text-red-600 hover:text-red-700 pb-12"
        >
          Log out
        </button>
      </aside>

      {/* Center Feed */}
      <main className="flex-1 p-8 max-w-2xl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Home Feed</h2>
          
          {hasStore ? (
            <Link href="/dashboard" className="bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-gray-800">
              My Store
            </Link>
          ) : (
            <Link href="/store/create" className="bg-blue-600 text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-blue-700">
              Open a Store
            </Link>
          )}
        </div>
        
        {/* Real Create Post Component */}
        <CreatePost />

        {/* Real Posts List */}
        <div className="space-y-6">
          {posts.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No posts yet. Be the first to post!</p>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500 uppercase">
                    {post.profiles?.display_name?.charAt(0) || post.profiles?.username?.charAt(0) || "U"}
                  </div>
                  <div>
                    <p className="font-semibold">{post.profiles?.display_name || "Unknown User"}</p>
                    <p className="text-xs text-gray-500">
                      @{post.profiles?.username || "user"} · {new Date(post.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <p className="mb-4 whitespace-pre-wrap">{post.content}</p>
                <div className="flex gap-6 text-sm text-gray-500">
                  <span>0 Likes</span>
                  <span>0 Comments</span>
                  <span className="ml-auto">Share</span>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Right Sidebar */}
      <aside className="hidden lg:block w-80 p-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold mb-4">Trending Products</h3>
          <p className="text-xs text-gray-500 mb-4">What everyone is shopping right now.</p>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500">1</span>
              <div>
                <p className="text-sm font-medium">Oversized Linen Blazer</p>
                <p className="text-xs text-gray-500">$128 · Trending</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500">2</span>
              <div>
                <p className="text-sm font-medium">Vintage Straight Denim</p>
                <p className="text-xs text-gray-500">$89 · Popular</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
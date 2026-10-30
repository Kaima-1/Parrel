"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CreatePost from "../components/CreatePost";

export default function Home() {
  const [email, setEmail] = useState<string | null>(null);
  const [hasStore, setHasStore] = useState(false);
  const [mounted, setMounted] = useState(false); // Prevents hydration error
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true); // Ensure this only runs on the client

    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email ?? null);
        
        const { data } = await supabase
          .from("stores")
          .select("id")
          .eq("owner_id", user.id)
          .single();
          
        if (data) setHasStore(true);
      }
    };
    getUser();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  // Prevents rendering mismatched HTML on server vs client
  if (!mounted) return null; 

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      {/* Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold mb-8">StyleSphere</h1>
        <nav className="flex flex-col gap-4 flex-1">
          <Link href="/" className="font-medium bg-gray-900 text-white px-4 py-2 rounded-md">Home</Link>
          <Link href="/cart" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Cart</Link>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Search</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Chat</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900 px-4 py-2">Me</a>
        </nav>
        
        {/* User Info & Logout */}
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
          
          {/* Conditionally render based on state */}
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
        
        <CreatePost />
        
        {/* Mock Post */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500">M</div>
            <div>
              <p className="font-semibold">Mia Chen</p>
              <p className="text-xs text-gray-500">@miastyle · 2h</p>
            </div>
          </div>
          <p className="mb-4">Layering neutrals for the transition into autumn. The oversized blazer is doing all the work here.</p>
          <p className="text-blue-600 mb-4">#OOTD</p>
          <div className="w-full h-64 bg-gray-100 rounded-lg mb-4"></div>
          <div className="flex gap-6 text-sm text-gray-500">
            <span>128 Likes</span>
            <span>14 Comments</span>
            <span className="ml-auto">Share</span>
          </div>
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
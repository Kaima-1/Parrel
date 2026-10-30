"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../../utils/supabase/client";
import { useParams } from "next/navigation";
import Navbar from "../../../components/Navbar";
import Link from "next/link";

export default function PublicProfilePage() {
  const params = useParams();
  const username = params.username as string;
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const fetchData = async () => {
      if (!username) return;
      
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("username", username)
        .single();

      if (profileData) {
        setProfile(profileData);

        const { data: postsData } = await supabase
          .from("posts")
          .select("*")
          .eq("user_id", profileData.id)
          .order("created_at", { ascending: false });
        if (postsData) setPosts(postsData);

        const { data: storeData } = await supabase
          .from("stores")
          .select("*")
          .eq("owner_id", profileData.id)
          .single();
        if (storeData) setStore(storeData);
      }
    };
    
    fetchData();
  }, [username, supabase]);

  if (!mounted) return null;
  if (!profile) return <div className="p-8 text-center text-gray-500">User not found.</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full pb-24 md:pb-8">
        <div className="bg-white p-6 md:p-8 rounded-xl shadow-sm border border-gray-100 mb-8 flex flex-col md:flex-row items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-4xl font-bold uppercase shrink-0">
            {profile.username?.charAt(0) || "U"}
          </div>
          <div className="text-center md:text-left flex-1">
            <h1 className="text-3xl font-bold">{profile.display_name}</h1>
            <p className="text-gray-500">@{profile.username}</p>
            <p className="mt-2 text-gray-700">{profile.bio || "No bio yet."}</p>
          </div>
          
          {store && (
            <Link href={`/store/${store.handle}`} className="bg-gray-900 text-white px-6 py-3 rounded-full font-medium hover:bg-gray-800 transition-colors">
              View Store
            </Link>
          )}
        </div>

        <h2 className="text-xl font-bold mb-4">Posts ({posts.length})</h2>
        <div className="space-y-4">
          {posts.length === 0 ? (
            <p className="text-gray-500">This user hasn't posted anything yet.</p>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <p className="whitespace-pre-wrap">{post.content}</p>
                <p className="text-xs text-gray-400 mt-4">{new Date(post.created_at).toLocaleDateString()}</p>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
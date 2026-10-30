"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../utils/supabase/client";
import Navbar from "../../components/Navbar";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [store, setStore] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const { data: profileData } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (profileData) setProfile(profileData);

      const { data: postsData } = await supabase
        .from("posts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (postsData) setPosts(postsData);

      const { data: storeData } = await supabase.from("stores").select("*").eq("owner_id", user.id).single();
      if (storeData) setStore(storeData);
    };
    fetchData();
  }, [router, supabase]);

  if (!mounted || !profile) return <div className="p-8">Loading...</div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full pb-24 md:pb-8">
        <div className="bg-white p-6 md:p-8 rounded-xl shadow-sm border border-gray-100 mb-8 flex flex-col md:flex-row items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-4xl font-bold uppercase shrink-0">
            {profile.display_name?.charAt(0) || "U"}
          </div>
          <div className="text-center md:text-left flex-1">
            <h1 className="text-3xl font-bold">{profile.display_name}</h1>
            <p className="text-gray-500">@{profile.username}</p>
            <p className="mt-2 text-gray-700">{profile.bio || "No bio yet."}</p>
          </div>
          {store && (
            <Link href={`/store/${store.handle}`} className="bg-gray-900 text-white px-6 py-3 rounded-full font-medium hover:bg-gray-800 transition-colors">
              View Public Store
            </Link>
          )}
        </div>

        <h2 className="text-xl font-bold mb-4">My Posts ({posts.length})</h2>
        <div className="space-y-4">
          {posts.length === 0 ? (
            <p className="text-gray-500">You haven't posted anything yet.</p>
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

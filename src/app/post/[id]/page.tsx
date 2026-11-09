"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import PostCard from "@/features/feed/components/PostCard";
import { getFollowingIds, hydratePosts } from "@/lib/social";

export default function SinglePostPage() {
  const params = useParams();
  const id = params.id as string;
  const supabase = createClient();
  const [post, setPost] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    const { data } = await supabase.from("posts").select("*, profiles ( display_name, username, avatar_url )").eq("id", id).maybeSingle();
    if (!data) return setState("missing");
    const [hydrated] = await hydratePosts(supabase, [data]);
    setPost(hydrated);
    if (user) {
      setFollowingIds(await getFollowingIds(supabase, user.id));
    }
    setState("ready");
  }, [id, supabase]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 min-w-0 flex justify-center md:py-8 pb-24 md:pb-8">
        <div className="w-full max-w-[470px]">
          {state === "loading" && <p className="text-center text-gray-500 py-10">Loading...</p>}
          {state === "missing" && (
            <div className="text-center py-16">
              <p className="text-gray-500 mb-4">This post is not available. It may have been deleted.</p>
              <Link href="/" className="text-blue-500 font-semibold">Back to home</Link>
            </div>
          )}
          {state === "ready" && post && <PostCard post={post} currentUser={user} onUpdate={load} followingIds={followingIds} />}
        </div>
      </main>
    </div>
  );
}

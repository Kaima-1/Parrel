"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { SinglePostSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import PostCard from "@/features/feed/components/PostCard";
import { getFollowingIds, hydratePosts } from "@/lib/social";

// A post opened on its own (from a chat, a notification, a link). Like Instagram: a back bar on top, the post centered
// on the page, and more posts from the same person underneath. It never opens the creator's whole feed.
export default function SinglePostPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const supabase = createClient();
  const [post, setPost] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    setUser(user);
    const { data } = await supabase.from("posts").select("*, profiles ( display_name, username, avatar_url )").eq("id", id).maybeSingle();
    if (!data) return setState("missing");
    const [hydrated] = await hydratePosts(supabase, [data]);
    setPost(hydrated);
    if (user) setFollowingIds(await getFollowingIds(supabase, user.id));
    setState("ready");
  }, [id, supabase]);

  useEffect(() => { load(); }, [load]);

  const back = () => { if (window.history.length > 1) router.back(); else router.push("/"); };

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] bg-[var(--app-bg)] text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 min-w-0 flex flex-col pb-24 md:pb-10">
        <div className="sticky top-[var(--topbar-h,53px)] md:top-0 z-30 flex items-center gap-1 h-14 px-2 glass border-b">
          <button onClick={back} aria-label="Back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-gray-200 dark:active:bg-white/10"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="font-bold text-lg">Post</h1>
        </div>

        <div className="flex-1 flex flex-col justify-center w-full max-w-[470px] mx-auto py-4 md:py-8">
          {state === "loading" && <LoadingGate><SinglePostSkeleton /></LoadingGate>}
          {state === "missing" && (
            <div className="text-center py-20 px-6">
              <p className="text-gray-500 mb-5">This post is not available. It may have been deleted.</p>
              <Link href="/" className="inline-flex h-11 px-6 items-center rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold text-sm">Back to home</Link>
            </div>
          )}
          {state === "ready" && post && <PostCard post={post} currentUser={user} onUpdate={load} followingIds={followingIds} />}
        </div>

      </main>
    </div>
  );
}

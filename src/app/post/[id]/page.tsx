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
import { getFollowingIds, hydratePosts, isVideoUrl } from "@/lib/social";

// A post opened on its own (from a chat, a notification, a link). Like Instagram: a back bar on top, the post centered
// on the page, and more posts from the same person underneath. It never opens the creator's whole feed.
export default function SinglePostPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const supabase = createClient();
  const [post, setPost] = useState<any>(null);
  const [more, setMore] = useState<any[]>([]);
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
    const { data: others } = await supabase.from("posts").select("id, content, image_url, image_urls").eq("user_id", data.user_id).neq("id", id).order("created_at", { ascending: false }).limit(12);
    setMore(others || []);
  }, [id, supabase]);

  useEffect(() => { load(); }, [load]);

  const back = () => { if (window.history.length > 1) router.back(); else router.push("/"); };
  const author = Array.isArray(post?.profiles) ? post.profiles[0] : post?.profiles;
  const mediaMore = more.filter((p) => p.image_urls?.length || p.image_url);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="sticky top-[var(--topbar-h,53px)] md:top-0 z-30 flex items-center gap-1 h-14 px-2 bg-gray-50/90 dark:bg-black/90 backdrop-blur-md border-b border-gray-200 dark:border-gray-800">
          <button onClick={back} aria-label="Back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-gray-200 dark:active:bg-white/10"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="font-bold text-lg">Post</h1>
        </div>

        <div className="w-full max-w-[470px] mx-auto md:pt-8">
          {state === "loading" && <LoadingGate><SinglePostSkeleton /></LoadingGate>}
          {state === "missing" && (
            <div className="text-center py-20 px-6">
              <p className="text-gray-500 mb-5">This post is not available. It may have been deleted.</p>
              <Link href="/" className="inline-flex h-11 px-6 items-center rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold text-sm">Back to home</Link>
            </div>
          )}
          {state === "ready" && post && <PostCard post={post} currentUser={user} onUpdate={load} followingIds={followingIds} />}
        </div>

        {state === "ready" && mediaMore.length > 0 && (
          <section className="w-full max-w-[935px] mx-auto mt-10 px-4">
            <div className="border-t border-gray-200 dark:border-gray-800 pt-6">
              <p className="text-sm text-gray-500 font-semibold mb-3">More posts from <Link href={`/user/${author?.username}`} className="text-gray-900 dark:text-white font-bold">@{author?.username}</Link></p>
              <div className="grid grid-cols-3 gap-0.5 md:gap-1 rounded-2xl overflow-hidden">
                {mediaMore.slice(0, 6).map((p) => {
                  const src = p.image_urls?.[0] || p.image_url;
                  return (
                    <Link key={p.id} href={`/post/${p.id}`} className="relative aspect-square bg-gray-100 dark:bg-[#16181C] block overflow-hidden active:opacity-80">
                      {isVideoUrl(src) ? <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover" /> : <img src={src} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

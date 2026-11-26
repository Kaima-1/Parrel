"use client";
import LoadingGate from "@/components/ui/LoadingGate";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PostCard from "@/features/feed/components/PostCard";
import Avatar from "@/components/ui/Avatar";
import { hydratePosts } from "@/lib/social";
import { FeedSkeleton } from "@/components/ui/PageSkeletons";

interface FeedItem { post: any; caption?: string | null; at?: string }

interface Props {
  title: string;
  items: FeedItem[];
  startId: string;
  me: { id: string };
  followingIds: string[];
  reposterName?: string;
  reposterDisplay?: string;
  reposterId?: string;
  reposterAvatar?: string | null;
  onClose: () => void;
}

// Opens a profile section (posts, reposts, saved, tagged) as one scrollable feed, starting at the tapped post
export default function ProfileFeed({ title, items, startId, me, followingIds, reposterName, reposterDisplay, reposterId, reposterAvatar, onClose }: Props) {
  const supabase = createClient();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const hydrated = await hydratePosts(supabase, items.map((i) => i.post));
    const byId = new Map(hydrated.map((p: any) => [p.id, p]));
    setPosts(items.map((i) => ({ ...(byId.get(i.post.id) || i.post), __caption: i.caption ?? null, __at: i.at })));
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // Jump to the post that was tapped once the feed has rendered
  useEffect(() => {
    if (loading) return;
    document.getElementById(`feed-post-${startId}`)?.scrollIntoView({ block: "start" });
  }, [loading, startId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <main className="fixed inset-0 md:left-20 z-[60] bg-[var(--app-bg)] overflow-y-auto overscroll-contain anim-fade">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] bg-[color-mix(in_srgb,var(--app-bg)_90%,transparent)] backdrop-blur-md border-b border-gray-200 dark:border-gray-800">
        <button onClick={onClose} aria-label="Back" className="p-2 -ml-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="font-bold text-lg">{title}</h2>
      </div>

      <div className="max-w-[470px] mx-auto pb-24 md:py-4 space-y-0 md:space-y-4">
        {loading ? (
          <LoadingGate><FeedSkeleton posts={2} /></LoadingGate>
        ) : (
          posts.map((post) => {
            const isText = !(post.image_urls?.length || post.image_url);
            const quote = reposterName && reposterId && isText
              ? { reposterId, reposterName, reposterAvatar, caption: post.__caption, at: post.__at }
              : undefined;
            return (
              <div key={post.id} id={`feed-post-${post.id}`} className="scroll-mt-16">
                <PostCard post={post} currentUser={me} onUpdate={load} followingIds={followingIds} quote={quote} />
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}

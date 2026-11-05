"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PostCard from "@/features/feed/components/PostCard";
import Avatar from "@/components/ui/Avatar";
import { hydratePosts } from "@/lib/social";
import { timeAgo } from "@/lib/time";
import Link from "next/link";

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
    <main className="fixed inset-0 md:left-20 z-[60] bg-gray-50 dark:bg-black overflow-y-auto overscroll-contain anim-fade">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-gray-50/90 dark:bg-black/90 backdrop-blur-md border-b border-gray-200 dark:border-gray-800">
        <button onClick={onClose} aria-label="Back" className="p-2 -ml-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="font-bold text-lg">{title}</h2>
      </div>

      <div className="max-w-[600px] mx-auto pb-24 md:py-4 space-y-0 md:space-y-4">
        {loading ? (
          <p className="text-center text-gray-500 py-10">Loading...</p>
        ) : (
          posts.map((post) => {
            const isText = !(post.image_urls?.length || post.image_url);
            const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
            const isQuote = !!reposterName && isText && !!post.__caption;
            return (
              <div key={post.id} id={`feed-post-${post.id}`} className="scroll-mt-16">
                {isQuote ? (
                  // Quote repost: the reposter's comment with the original post embedded, like a quote tweet
                  <article className="bg-white dark:bg-[#16181C] border-b md:border border-gray-200 dark:border-gray-800 md:rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <Avatar url={reposterAvatar} name={reposterName} size={32} userId={reposterId} username={reposterName} />
                      <div className="min-w-0 flex items-center gap-2">
                        <Link href={`/user/${reposterName}`} className="font-bold text-sm truncate">{reposterDisplay || reposterName}</Link>
                        <span className="text-xs text-gray-500 truncate">@{reposterName}</span>
                        {post.__at && <span className="text-xs text-gray-400 shrink-0">{timeAgo(post.__at)}</span>}
                      </div>
                    </div>
                    <p className="mt-2 text-[15px] whitespace-pre-wrap break-words">{post.__caption}</p>
                    <Link href={`/post/${post.id}`} className="mt-3 block border border-gray-200 dark:border-gray-700 rounded-xl p-3 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                      <div className="flex items-center gap-2 mb-1">
                        <Avatar url={author?.avatar_url} name={author?.username} size={22} />
                        <span className="text-sm font-bold truncate">{author?.display_name || author?.username}</span>
                        <span className="text-xs text-gray-500 truncate">@{author?.username}</span>
                        <span className="text-xs text-gray-400 shrink-0">{timeAgo(post.created_at)}</span>
                      </div>
                      <p className="text-[15px] whitespace-pre-wrap break-words line-clamp-6">{post.content}</p>
                    </Link>
                    <div className="flex items-center gap-5 mt-3 text-sm text-gray-500">
                      <span>{post.likes?.length || 0} likes</span>
                      <span>{post.comments?.length || 0} comments</span>
                      <span>{post.reposts?.length || 0} reposts</span>
                      <Link href={`/post/${post.id}`} className="ml-auto font-semibold text-blue-500 hover:text-blue-600">Open post</Link>
                    </div>
                  </article>
                ) : (
                  <>
                    {post.__caption && <p className="px-4 md:px-1 pb-2 text-sm break-words">{post.__caption}</p>}
                    <PostCard post={post} currentUser={me} onUpdate={load} followingIds={followingIds} />
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}

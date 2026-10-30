"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CreatePost from "../components/CreatePost";
import Navbar from "../components/Navbar";

export default function Home() {
  const [hasStore, setHasStore] = useState(false);
  const [posts, setPosts] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  
  const router = useRouter();
  const supabase = createClient();

  const fetchPosts = async () => {
    const { data: postsData } = await supabase
      .from("posts")
      .select(`*, profiles ( display_name, username )`)
      .order("created_at", { ascending: false });

    if (postsData) {
      const postIds = postsData.map(p => p.id);
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name )`).in("post_id", postIds);

      const postsWithData = postsData.map(post => ({
        ...post,
        likes: likesData?.filter(l => l.post_id === post.id) || [],
        comments: commentsData?.filter(c => c.post_id === post.id) || []
      }));
      setPosts(postsWithData);
    }
  };

  useEffect(() => {
    setMounted(true);
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
        if (storeData) setHasStore(true);
      }
      await fetchPosts();
    };
    init();
  }, [supabase]);

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!userId) return;
    if (isLiked) {
      await supabase.from("likes").delete().eq("post_id", postId).eq("user_id", userId);
    } else {
      await supabase.from("likes").insert({ post_id: postId, user_id: userId });
    }
    fetchPosts();
  };

  if (!mounted) return null; 

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 text-gray-900">
      <Navbar />

      <main className="flex-1 p-4 md:p-8 max-w-2xl mx-auto w-full pb-24 md:pb-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Home Feed</h2>
          {hasStore ? (
            <Link href="/dashboard" className="bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-gray-800">My Store</Link>
          ) : (
            <Link href="/store/create" className="bg-blue-600 text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-blue-700">Open a Store</Link>
          )}
        </div>
        
        <CreatePost onPostCreated={fetchPosts} />

        <div className="space-y-6">
          {posts.length === 0 ? (
             <p className="text-gray-500 text-center py-8">No posts yet. Be the first to post!</p>
          ) : posts.map((post) => {
            const likesCount = post.likes?.length || 0;
            const isLiked = post.likes?.some((l: any) => l.user_id === userId);
            
            return (
              <div key={post.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-4">
                  <Link href={`/user/${post.profiles?.username}`} className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500 uppercase hover:opacity-80">
                    {post.profiles?.username?.charAt(0) || "U"}
                  </Link>
                  <div>
                    <Link href={`/user/${post.profiles?.username}`} className="font-semibold hover:underline">
                      @{post.profiles?.username || "user"}
                    </Link>
                  </div>
                </div>
                
                <p className="mb-4 whitespace-pre-wrap">{post.content}</p>
                
                <div className="flex gap-6 text-sm text-gray-500 mb-4">
                  <button onClick={() => handleLike(post.id, isLiked)} className={`flex items-center gap-1 hover:text-red-500 ${isLiked ? 'text-red-500' : ''}`}>
                    {isLiked ? '❤️' : '🤍'} {likesCount} Likes
                  </button>
                  <span className="flex items-center gap-1">💬 {post.comments?.length || 0} Comments</span>
                  <span className="ml-auto">Share</span>
                </div>

                <div className="border-t border-gray-100 pt-4">
                  {post.comments?.map((comment: any) => (
                    <div key={comment.id} className="mb-2 text-sm">
                      <span className="font-semibold">{comment.profiles?.display_name || "User"}: </span>
                      <span>{comment.content}</span>
                    </div>
                  ))}
                  <CommentInput postId={post.id} onCommentAdded={fetchPosts} />
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

function CommentInput({ postId, onCommentAdded }: { postId: string, onCommentAdded: () => void }) {
  const [content, setContent] = useState("");
  const supabase = createClient();

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("comments").insert({
      post_id: postId,
      user_id: user.id,
      content: content.trim(),
    });
    setContent("");
    onCommentAdded();
  };

  return (
    <form onSubmit={handleComment} className="flex gap-2 mt-2">
      <input
        type="text"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Add a comment..."
        className="flex-1 text-sm border-none bg-gray-50 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-100"
      />
      <button type="submit" className="text-blue-600 text-sm font-semibold px-2">Post</button>
    </form>
  );
}

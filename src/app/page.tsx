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
  const [userId, setUserId] = useState<string | null>(null);
  
  const router = useRouter();
  const supabase = createClient();

  const fetchPosts = async () => {
    // 1. Fetch posts
    const { data: postsData, error } = await supabase
      .from("posts")
      .select(`*, profiles ( display_name, username )`)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching posts:", error);
      return;
    }

    if (postsData) {
      // 2. Fetch all likes and comments for these posts
      const postIds = postsData.map(p => p.id);
      
      const { data: likesData } = await supabase.from("likes").select("*").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select(`*, profiles ( display_name )`).in("post_id", postIds);

      // 3. Attach likes and comments to posts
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
        setEmail(user.email ?? null);
        const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
        if (storeData) setHasStore(true);
      }
      await fetchPosts();
    };
    init();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!userId) return;
    if (isLiked) {
      await supabase.from("likes").delete().eq("post_id", postId).eq("user_id", userId);
    } else {
      await supabase.from("likes").insert({ post_id: postId, user_id: userId });
    }
    fetchPosts(); // Refresh counts
  };

  if (!mounted) return null; 

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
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
        <button onClick={handleLogout} className="text-left text-sm font-medium text-red-600 hover:text-red-700 pb-12">Log out</button>
      </aside>

      <main className="flex-1 p-8 max-w-2xl">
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
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500 uppercase">
                    {post.profiles?.display_name?.charAt(0) || "U"}
                  </div>
                  <div>
                    <p className="font-semibold">{post.profiles?.display_name || "Unknown"}</p>
                    <p className="text-xs text-gray-500">@{post.profiles?.username || "user"}</p>
                  </div>
                </div>
                
                <p className="mb-4 whitespace-pre-wrap">{post.content}</p>
                
                <div className="flex gap-6 text-sm text-gray-500 mb-4">
                  <button onClick={() => handleLike(post.id, isLiked)} className={`flex items-center gap-1 hover:text-red-500 ${isLiked ? 'text-red-500' : ''}`}>
                    {isLiked ? '❤️' : '🤍'} {likesCount} Likes
                  </button>
                  <span>💬 {post.comments?.length || 0} Comments</span>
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

      <aside className="hidden lg:block w-80 p-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold mb-4">Trending Products</h3>
          <p className="text-xs text-gray-500 mb-4">What everyone is shopping right now.</p>
        </div>
      </aside>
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
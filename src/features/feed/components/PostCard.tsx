"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function PostCard({ post, currentUser, onUpdate }: { post: any, currentUser: any, onUpdate: () => void }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  
  const supabase = createClient();

  const likesCount = post.likes?.length || 0;
  const isLiked = post.likes?.some((l: any) => l.user_id === currentUser?.id);
  
  const topLevelComments = post.comments?.filter((c: any) => !c.parent_id) || [];
  const commentsCount = post.comments?.length || 0;

  const handleLike = async () => {
    if (!currentUser) return;
    if (isLiked) {
      await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", currentUser.id);
    } else {
      await supabase.from("likes").insert({ post_id: post.id, user_id: currentUser.id });
    }
    onUpdate();
  };

  const submitComment = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    const text = parentId ? replyText : commentText;
    if (!text.trim() || !currentUser) return;

    await supabase.from("comments").insert({
      post_id: post.id,
      user_id: currentUser.id,
      content: text.trim(),
      parent_id: parentId
    });
    
    if (parentId) {
      setReplyText("");
      setReplyingTo(null);
    } else {
      setCommentText("");
    }
    
    setShowComments(true);
    onUpdate();
  };

  return (
    <div className="bg-white dark:bg-[#16181C] border-b md:border border-gray-200 dark:border-gray-800 sm:rounded-none md:rounded-xl md:mb-6 pb-4 md:pb-0 shadow-sm transition-colors">
      {/* Header */}
      <div className="flex items-center gap-3 p-4">
        <Link href={`/user/${post.profiles?.username}`} className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center font-bold text-gray-500 dark:text-gray-300 uppercase hover:opacity-80 text-sm transition-colors">
          {post.profiles?.username?.charAt(0) || "U"}
        </Link>
        <div className="flex-1">
          <Link href={`/user/${post.profiles?.username}`} className="font-semibold text-sm text-gray-900 dark:text-white hover:underline transition-colors">
            @{post.profiles?.username || "user"}
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pb-2">
        <p className="whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-100 transition-colors">{post.content}</p>
      </div>

      {/* Action Icons */}
      <div className="flex items-center gap-4 px-4 py-2 mt-1">
        <button onClick={handleLike} className="hover:opacity-70 transition-opacity">
          {isLiked ? (
            <svg className="w-7 h-7 text-red-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          ) : (
            <svg className="w-7 h-7 text-gray-700 dark:text-gray-400 hover:text-gray-500 dark:hover:text-gray-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
          )}
        </button>
        <button onClick={() => setShowComments(!showComments)} className="hover:opacity-70 transition-opacity">
          <svg className="w-7 h-7 text-gray-700 dark:text-gray-400 hover:text-gray-500 dark:hover:text-gray-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
        </button>
        <button className="hover:opacity-70 transition-opacity">
          <svg className="w-7 h-7 text-gray-700 dark:text-gray-400 hover:text-gray-500 dark:hover:text-gray-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
        </button>
      </div>

      {/* Likes */}
      <div className="px-4 text-sm font-semibold mb-1 text-gray-900 dark:text-white transition-colors">
        {likesCount} {likesCount === 1 ? 'like' : 'likes'}
      </div>

      {/* Comments Toggle */}
      {commentsCount > 0 && !showComments && (
        <button onClick={() => setShowComments(true)} className="px-4 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
          View all {commentsCount} comments
        </button>
      )}

      {/* Expanded Comments Section */}
      {showComments && (
        <div className="px-4 mt-2 space-y-3 max-h-64 overflow-y-auto pr-2">
          {topLevelComments.map((comment: any) => {
            const replies = post.comments.filter((r: any) => r.parent_id === comment.id);
            
            return (
              <div key={comment.id} className="text-sm">
                <div className="text-gray-800 dark:text-gray-200">
                  <span className="font-semibold mr-1 hover:underline cursor-pointer text-gray-900 dark:text-white">@{comment.profiles?.username || "user"}</span>
                  <span>{comment.content}</span>
                </div>
                
                <button 
                  onClick={() => {
                    setReplyingTo(replyingTo === comment.id ? null : comment.id);
                    setReplyText(`@${comment.profiles?.username} `);
                  }}
                  className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-1 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                >
                  Reply
                </button>

                {replies.length > 0 && (
                  <div className="ml-4 pl-3 border-l-2 border-gray-100 dark:border-gray-700 mt-2 space-y-2">
                    {replies.map((reply: any) => (
                      <div key={reply.id} className="text-gray-800 dark:text-gray-200">
                        <span className="font-semibold mr-1 hover:underline cursor-pointer text-gray-900 dark:text-white">@{reply.profiles?.username || "user"}</span>
                        <span>{reply.content}</span>
                      </div>
                    ))}
                  </div>
                )}

                {replyingTo === comment.id && (
                  <form onSubmit={(e) => submitComment(e, comment.id)} className="mt-2 ml-4 flex items-center gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      autoFocus
                      className="flex-1 text-xs bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white rounded-full px-3 py-1.5 focus:outline-none transition-colors"
                    />
                    <button type="submit" disabled={!replyText.trim()} className="text-blue-500 text-xs font-semibold disabled:opacity-50">Reply</button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Main Add Comment Input */}
      <form onSubmit={(e) => submitComment(e, null)} className="px-4 mt-3 flex items-center gap-2">
        <input
          type="text"
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="Add a comment..."
          className="flex-1 text-sm bg-transparent border-none focus:outline-none placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white transition-colors"
        />
        {commentText.trim() && (
          <button type="submit" className="text-blue-500 text-sm font-semibold hover:text-blue-700 dark:hover:text-blue-400 transition-colors">Post</button>
        )}
      </form>
    </div>
  );
}
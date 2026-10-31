"use client";

import { useState, useRef, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function PostCard({ post, currentUser, onUpdate }: { post: any, currentUser: any, onUpdate: () => void }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const lastTap = useRef<number>(0);
  
  const supabase = createClient();
  const scrollRef = useRef<HTMLDivElement>(null);

  const likesCount = post.likes?.length || 0;
  const isLiked = post.likes?.some((l: any) => l.user_id === currentUser?.id);
  const isSaved = post.saves?.some((s: any) => s.user_id === currentUser?.id);
  
  const topLevelComments = post.comments?.filter((c: any) => !c.parent_id) || [];
  const commentsCount = post.comments?.length || 0;
  const images = post.image_urls || [];

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(""), 2500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  useEffect(() => {
    checkScrollPosition();
    window.addEventListener('resize', checkScrollPosition);
    return () => window.removeEventListener('resize', checkScrollPosition);
  }, [images]);

  const checkScrollPosition = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 2);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 2);
    }
  };

  const handleLike = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!currentUser) return;
    if (isLiked) {
      await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", currentUser.id);
    } else {
      await supabase.from("likes").insert({ post_id: post.id, user_id: currentUser.id });
    }
    onUpdate();
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return;
    if (isSaved) {
      await supabase.from("saves").delete().eq("post_id", post.id).eq("user_id", currentUser.id);
      setToastMessage("Removed from saved");
    } else {
      await supabase.from("saves").insert({ post_id: post.id, user_id: currentUser.id });
      setToastMessage("Post saved!");
    }
    onUpdate();
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const postUrl = `${window.location.origin}/post/${post.id}`;
    try {
      await navigator.clipboard.writeText(postUrl);
      setToastMessage("Link copied to clipboard!");
    } catch (err) {
      setToastMessage("Failed to copy link.");
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!isLiked) handleLike();
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 800);
    }
    lastTap.current = now;
  };

  const submitComment = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    const text = parentId ? replyText : commentText;
    if (!text.trim() || !currentUser) return;
    await supabase.from("comments").insert({
      post_id: post.id, user_id: currentUser.id, content: text.trim(), parent_id: parentId
    });
    if (parentId) { setReplyText(""); setReplyingTo(null); } else { setCommentText(""); }
    setShowComments(true);
    onUpdate();
  };

  const scrollImages = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { clientWidth } = scrollRef.current;
      const scrollAmount = direction === 'left' ? -clientWidth : clientWidth;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="bg-white dark:bg-[#16181C] border-b md:border border-gray-200 dark:border-gray-800 sm:rounded-none md:rounded-xl md:mb-6 pb-2 md:pb-0 shadow-sm transition-colors relative">
      {toastMessage && (
        <div className="fixed bottom-24 md:bottom-10 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[100] text-sm font-semibold animate-in slide-in-from-bottom-5 fade-in duration-300">
          {toastMessage}
        </div>
      )}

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

      <div className="px-4 pb-2">
        {post.content && <p className="whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-100 mb-2 transition-colors">{post.content}</p>}
      </div>

      {images.length > 0 && (
        <div className="px-2 md:px-0 relative group select-none">
          {images.length === 1 ? (
            <div onClick={handleDoubleTap} className="aspect-video w-full bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden relative">
               <img src={images[0]} alt="Post media" className="w-full h-full object-cover" />
               {showHeartBurst && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><svg className="w-24 h-24 text-white drop-shadow-lg animate-in zoom-in spin-in-12 duration-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>}
            </div>
          ) : (
            <>
              <div ref={scrollRef} onScroll={checkScrollPosition} onClick={handleDoubleTap} className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide gap-2 rounded-lg pb-2">
                {images.map((url: string, i: number) => (
                  <div key={i} className="w-[85%] md:w-full shrink-0 snap-center aspect-square md:aspect-video bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden relative">
                    <img src={url} alt={`Post media ${i}`} className="w-full h-full object-cover" />
                    {showHeartBurst && i === 0 && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><svg className="w-24 h-24 text-white drop-shadow-lg animate-in zoom-in spin-in-12 duration-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>}
                  </div>
                ))}
              </div>
              {canScrollLeft && (
                <button onClick={(e) => { e.stopPropagation(); scrollImages('left'); }} className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center bg-black/40 hover:bg-black/60 text-white rounded-full backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 z-10">
                  <svg className="w-5 h-5 translate-x-[-1px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg>
                </button>
              )}
              {canScrollRight && (
                <button onClick={(e) => { e.stopPropagation(); scrollImages('right'); }} className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center bg-black/40 hover:bg-black/60 text-white rounded-full backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 z-10">
                  <svg className="w-5 h-5 translate-x-[1px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Modern Rounded Action Buttons */}
      <div className="flex items-center gap-1 px-2 py-2 mt-1">
        <button onClick={handleLike} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all active:scale-75 transform duration-200">
          {isLiked ? (
            <svg className="w-6 h-6 text-red-500 animate-in zoom-in duration-300" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          ) : (
            <svg className="w-6 h-6 text-gray-800 dark:text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
          )}
        </button>
        
        <button onClick={() => setShowComments(!showComments)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all active:scale-75 transform duration-200">
          <svg className="w-6 h-6 text-gray-800 dark:text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
        </button>
        
        <button onClick={handleShare} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all active:scale-75 transform duration-200">
          <svg className="w-6 h-6 text-gray-800 dark:text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
        </button>
        
        <button onClick={handleSave} className="ml-auto p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all active:scale-75 transform duration-200">
          {isSaved ? (
            <svg className="w-6 h-6 text-black dark:text-white animate-in zoom-in duration-300" fill="currentColor" viewBox="0 0 24 24"><path d="M5 3a2 2 0 00-2 2v16l9-4 9 4V5a2 2 0 00-2-2H5z"/></svg>
          ) : (
            <svg className="w-6 h-6 text-gray-800 dark:text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
          )}
        </button>
      </div>

      <div className="px-4 text-sm font-semibold mb-1 text-gray-900 dark:text-white transition-colors">
        {likesCount} {likesCount === 1 ? 'like' : 'likes'}
      </div>

      {commentsCount > 0 && !showComments && (
        <button onClick={() => setShowComments(true)} className="px-4 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
          View all {commentsCount} comments
        </button>
      )}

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
                <button onClick={() => { setReplyingTo(replyingTo === comment.id ? null : comment.id); setReplyText(`@${comment.profiles?.username} `); }} className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-1 hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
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
                    <input type="text" value={replyText} onChange={(e) => setReplyText(e.target.value)} autoFocus className="flex-1 text-xs bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white rounded-full px-3 py-1.5 focus:outline-none transition-colors" />
                    <button type="submit" disabled={!replyText.trim()} className="text-blue-500 text-xs font-semibold disabled:opacity-50">Reply</button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={(e) => submitComment(e, null)} className="px-4 mt-3 flex items-center gap-2 pb-2">
        <input type="text" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add a comment..." className="flex-1 text-sm bg-transparent border-none focus:outline-none placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white transition-colors" />
        {commentText.trim() && <button type="submit" className="text-blue-500 text-sm font-semibold hover:text-blue-700 dark:hover:text-blue-400 transition-colors">Post</button>}
      </form>
    </div>
  );
}
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import { EMPTY_IDS, getOrCreateConversation, isVideoUrl, notify, setFollow } from "@/lib/social";

type PanelType = "likes" | "comments" | "share" | "reposts" | "menu" | "repostCaption";
const SIDE_PANELS: PanelType[] = ["likes", "comments", "share", "reposts"];

interface PostCardProps {
  post: any;
  currentUser: { id: string } | null;
  onUpdate?: () => void;
  followingIds?: string[];
  /** @deprecated Story rings now come from StoriesProvider. Kept so older callers still compile. */
  storyUserIds?: string[];
  // Kept so older pages that still pass them keep compiling. The card manages its own panel now.
  activePanelInfo?: unknown;
  setActivePanelInfo?: unknown;
}

const first = (v: any) => (Array.isArray(v) ? v[0] : v);
// Posts already counted as viewed in this browser session
const recordedViews = new Set<string>();

const HeartFilled = ({ cls }: { cls: string }) => (
  <svg className={cls} fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
);
const HeartOutline = ({ cls }: { cls: string }) => (
  <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
);

export default function PostCard({ post, currentUser, onUpdate, followingIds = EMPTY_IDS }: PostCardProps) {
  const supabase = createClient();
  const router = useRouter();
  const me = currentUser?.id ?? null;
  // Guests can read everything, but liking, commenting, following and friends send them to log in
  const guardAuth = () => { if (me) return true; router.push(loginUrl()); return false; };
  const isOwn = me === post.user_id;
  const author = first(post.profiles) || {};

  const [panel, setPanel] = useState<PanelType | null>(null);
  const [toast, setToast] = useState("");
  const [hidden, setHidden] = useState(false);
  const [loadingPanel, setLoadingPanel] = useState(false);
  const [likers, setLikers] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [following, setFollowing] = useState<string[]>(followingIds);
  const [people, setPeople] = useState<any[]>([]);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [shareQuery, setShareQuery] = useState("");
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [imgIndex, setImgIndex] = useState(0);
  const [captionOpen, setCaptionOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [repostRows, setRepostRows] = useState<any[]>([]);
  const [repostCaption, setRepostCaption] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  // All slides share one frame sized from the first photo, so mixed shapes never leave gaps
  const [ratio, setRatio] = useState(1);
  const fitRatio = (w: number, h: number) => { if (w && h) setRatio(Math.min(1.91, Math.max(0.8, w / h))); };
  const [replyRepostId, setReplyRepostId] = useState<string | null>(null);
  const [repostReplyText, setRepostReplyText] = useState("");

  const lastTap = useRef(0);
  const busy = useRef(false);

  const serverFlags = {
    liked: !!post.likes?.some((l: any) => l.user_id === me),
    saved: !!post.saves?.some((s: any) => s.user_id === me),
    reposted: !!post.reposts?.some((r: any) => r.user_id === me),
    likes: post.likes?.length || 0,
    reposts: post.reposts?.length || 0,
  };
  const [flags, setFlags] = useState(serverFlags);
  useEffect(() => {
    setFlags(serverFlags);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.likes, post.saves, post.reposts, me]);

  useEffect(() => setFollowing(followingIds), [followingIds]);

  const images: string[] = post.image_urls?.length ? post.image_urls : post.image_url ? [post.image_url] : [];
  const hasMedia = images.length > 0;
  // Never show more than 5 dots; the window slides toward the end and small dots hint at more
  const MAX_DOTS = 5;
  const dots = images.length <= MAX_DOTS
    ? images.map((_, i) => ({ i, small: false }))
    : (() => {
        const start = Math.min(Math.max(imgIndex - 2, 0), images.length - MAX_DOTS);
        return Array.from({ length: MAX_DOTS }, (_, k) => ({
          i: start + k,
          small: (k === 0 && start > 0) || (k === MAX_DOTS - 1 && start + MAX_DOTS < images.length),
        }));
      })();
  const commentsCount = post.comments?.length || 0;
  const postPath = `/post/${post.id}`;
  const postUrl = typeof window !== "undefined" ? `${window.location.origin}${postPath}` : postPath;

  // Count a view once a post has been on screen for a moment (once per person per day on the server)
  useEffect(() => {
    const el = cardRef.current;
    if (!el || recordedViews.has(post.id)) return;
    let timer: any;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !recordedViews.has(post.id)) {
        timer = setTimeout(async () => {
          recordedViews.add(post.id);
          let key = localStorage.getItem("viewer_key");
          if (!key) { key = crypto.randomUUID(); localStorage.setItem("viewer_key", key); }
          await supabase.rpc("record_post_view", { p_post_id: post.id, p_viewer: me || key });
        }, 1000);
      } else clearTimeout(timer);
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => { observer.disconnect(); clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, me]);

  // Toast auto hide
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // Click outside closes the open popup
  useEffect(() => {
    if (!panel) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Element;
      if (target.closest?.(`[data-popover="${post.id}"]`) || target.closest?.(`[data-panel-trigger="${post.id}"]`)) return;
      setPanel(null);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [panel, post.id]);

  // Make room for the side popup so the post and the popup are both fully visible
  useEffect(() => {
    if (!panel || !SIDE_PANELS.includes(panel)) return;
    document.body.dataset.panel = "open";
    return () => { delete document.body.dataset.panel; };
  }, [panel]);

  // My own repost caption (the pencil next to the repost button edits it)
  const serverCaption: string = (post.reposts || []).find((r: any) => r.user_id === me)?.caption || "";
  const [myCaption, setMyCaption] = useState(serverCaption);
  useEffect(() => setMyCaption(serverCaption), [serverCaption]);
  useEffect(() => { if (panel === "repostCaption") setRepostCaption(myCaption); }, [panel, myCaption]);

  const loadComments = async () => {
    const { data, error } = await supabase
      .from("comments")
      .select("*, profiles ( id, username, display_name, avatar_url )")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = data || [];
    const ids = rows.map((c: any) => c.id);
    const { data: cl } = ids.length ? await supabase.from("comment_likes").select("*").in("comment_id", ids) : { data: [] as any[] };
    setComments(rows.map((c: any) => ({ ...c, profiles: first(c.profiles), likes: (cl || []).filter((x: any) => x.comment_id === c.id) })));
  };

  const loadReposts = async () => {
    const { data, error } = await supabase
      .from("reposts")
      .select("id, user_id, caption, created_at, profiles ( id, username, display_name, avatar_url )")
      .eq("post_id", post.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const rows = data || [];
    const ids = rows.map((r: any) => r.id);
    let likesData: any[] = [];
    let repliesData: any[] = [];
    if (ids.length) {
      const [l, r] = await Promise.all([
        supabase.from("repost_likes").select("repost_id, user_id").in("repost_id", ids),
        supabase.from("repost_replies").select("id, repost_id, user_id, content, created_at, profiles ( id, username, avatar_url )").in("repost_id", ids).order("created_at", { ascending: true }),
      ]);
      likesData = l.data || [];
      repliesData = r.data || [];
    }
    setRepostRows(rows.map((r: any) => ({
      ...r,
      profiles: first(r.profiles),
      likes: likesData.filter((x) => x.repost_id === r.id),
      replies: repliesData.filter((x) => x.repost_id === r.id).map((x) => ({ ...x, profiles: first(x.profiles) })),
    })));
  };

  // Load data whenever a popup opens
  useEffect(() => {
    if (!panel) return;
    let cancelled = false;
    (async () => {
      setLoadingPanel(true);
      try {
        if (me && (panel === "likes" || panel === "menu" || panel === "reposts")) {
          const { data } = await supabase.from("follows").select("following_id").eq("follower_id", me);
          if (!cancelled && data) setFollowing(data.map((f: any) => f.following_id));
        }
        if (panel === "likes") {
          const { data, error } = await supabase.from("likes").select("user_id, profiles ( id, username, display_name, avatar_url )").eq("post_id", post.id);
          if (error) throw error;
          if (!cancelled) setLikers((data || []).map((l: any) => first(l.profiles)).filter(Boolean));
        } else if (panel === "comments") {
          await loadComments();
        } else if (panel === "reposts") {
          await loadReposts();
        } else if (panel === "share") {
          const { data, error } = await supabase.from("profiles").select("id, username, display_name, avatar_url").neq("id", me ?? "").order("username").limit(100);
          if (error) throw error;
          if (!cancelled) setPeople(data || []);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setToast("Could not load. Please try again.");
      } finally {
        if (!cancelled) setLoadingPanel(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel, post.id, me]);

  const togglePanel = (type: PanelType) => setPanel((p) => (p === type ? null : type));

  // ---------- Handlers ----------
  const handleLike = async () => {
    if (!guardAuth() || busy.current) return;
    busy.current = true;
    const was = flags.liked;
    setFlags((f) => ({ ...f, liked: !was, likes: f.likes + (was ? -1 : 1) }));
    try {
      if (was) {
        const { error } = await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", me);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("likes").insert({ post_id: post.id, user_id: me });
        if (error) throw error;
        await notify(supabase, post.user_id, me!, "like", post.id);
      }
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setFlags((f) => ({ ...f, liked: was, likes: f.likes + (was ? 1 : -1) }));
      setToast("Could not update like.");
    } finally {
      busy.current = false;
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300 && !flags.liked) handleLike();
    lastTap.current = now;
  };

  const handleSave = async () => {
    if (!guardAuth()) return;
    const was = flags.saved;
    setFlags((f) => ({ ...f, saved: !was }));
    try {
      if (was) {
        const { error } = await supabase.from("saves").delete().eq("post_id", post.id).eq("user_id", me);
        if (error) throw error;
        setToast("Removed from saved");
      } else {
        const { error } = await supabase.from("saves").insert({ post_id: post.id, user_id: me });
        if (error) throw error;
        setToast("Post saved");
      }
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setFlags((f) => ({ ...f, saved: was }));
      setToast("Could not save post.");
    }
  };

  const doRepost = async (caption?: string) => {
    if (!guardAuth()) return;
    setFlags((f) => ({ ...f, reposted: true, reposts: f.reposts + 1 }));
    setPanel(null);
    try {
      const { error } = await supabase.from("reposts").insert({ post_id: post.id, user_id: me, caption: caption?.trim() || null });
      if (error) throw error;
      await notify(supabase, post.user_id, me!, "repost", post.id);
      setToast(caption?.trim() ? "Reposted with your caption" : "Reposted");
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setFlags((f) => ({ ...f, reposted: false, reposts: f.reposts - 1 }));
      setToast("Could not repost.");
    }
  };

  const undoRepost = async () => {
    if (!guardAuth()) return;
    setFlags((f) => ({ ...f, reposted: false, reposts: Math.max(0, f.reposts - 1) }));
    setPanel(null);
    try {
      const { error } = await supabase.from("reposts").delete().eq("post_id", post.id).eq("user_id", me);
      if (error) throw error;
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setFlags((f) => ({ ...f, reposted: true, reposts: f.reposts + 1 }));
      setToast("Could not undo repost.");
    }
  };

  const saveCaption = async () => {
    if (!guardAuth()) return;
    const text = repostCaption.trim();
    try {
      const { error } = await supabase.from("reposts").update({ caption: text || null }).eq("post_id", post.id).eq("user_id", me);
      if (error) throw error;
      setMyCaption(text);
      setPanel(null);
      setToast(text ? "Caption saved" : "Caption removed");
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setToast("Could not save caption.");
    }
  };

  const toggleRepost = () => (flags.reposted ? undoRepost() : doRepost());

  const toggleRepostLike = async (r: any) => {
    if (!guardAuth()) return;
    const liked = r.likes.some((l: any) => l.user_id === me);
    setRepostRows((prev) => prev.map((x) => x.id !== r.id ? x : { ...x, likes: liked ? x.likes.filter((l: any) => l.user_id !== me) : [...x.likes, { repost_id: r.id, user_id: me }] }));
    try {
      const { error } = liked
        ? await supabase.from("repost_likes").delete().eq("repost_id", r.id).eq("user_id", me)
        : await supabase.from("repost_likes").insert({ repost_id: r.id, user_id: me });
      if (error) throw error;
    } catch (err) {
      console.error(err);
      await loadReposts().catch(() => {});
    }
  };

  const submitRepostReply = async (e: React.FormEvent, r: any) => {
    e.preventDefault();
    const text = repostReplyText.trim();
    if (!text || !guardAuth()) return;
    try {
      const { error } = await supabase.from("repost_replies").insert({ repost_id: r.id, user_id: me, content: text });
      if (error) throw error;
      await notify(supabase, r.user_id, me!, "comment", post.id);
      setRepostReplyText("");
      setReplyRepostId(null);
      await loadReposts();
    } catch (err) {
      console.error(err);
      setToast("Could not send reply.");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(postUrl);
      setToast("Link copied");
    } catch {
      setToast("Could not copy link.");
    }
    setPanel(null);
  };

  const sendToUser = async (person: any) => {
    if (!me || sentTo.includes(person.id)) return;
    try {
      const convId = await getOrCreateConversation(supabase, me, person.id);
      const { error } = await supabase.from("messages").insert({ conversation_id: convId, sender_id: me, content: postUrl });
      if (error) throw error;
      // A deleted chat should reappear when someone sends into it
      await supabase.from("chat_settings").update({ is_deleted: false }).eq("user_id", person.id).eq("other_user_id", me);
      setSentTo((s) => [...s, person.id]);
      setToast(`Sent to @${person.username}`);
    } catch (err) {
      console.error(err);
      setToast("Could not send. Please try again.");
    }
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(postUrl)}`, "_blank", "noopener,noreferrer");
    setPanel(null);
  };

  const shareNative = async () => {
    try {
      await (navigator as any).share({ title: "StyleSphere post", url: postUrl });
      setPanel(null);
    } catch {
      /* user cancelled */
    }
  };

  const toggleFollowUser = async (targetId: string) => {
    if (targetId === me || !guardAuth()) return;
    const was = following.includes(targetId);
    setFollowing((prev) => (was ? prev.filter((id) => id !== targetId) : [...prev, targetId]));
    try {
      await setFollow(supabase, me!, targetId, !was);
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setFollowing((prev) => (was ? [...prev, targetId] : prev.filter((id) => id !== targetId)));
      setToast("Could not update follow.");
    }
  };

  const reportPost = async () => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("post_reports").insert({ post_id: post.id, reporter_id: me, reason: "reported" });
    setPanel(null);
    if (error && error.code !== "23505") { console.error(error); setToast("Could not report post."); return; }
    setToast("Thanks, we will review this post.");
  };

  const hidePost = async () => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("hidden_posts").insert({ user_id: me, post_id: post.id });
    if (error && error.code !== "23505") { console.error(error); setToast("Could not hide post."); setPanel(null); return; }
    setHidden(true);
    onUpdate?.();
  };

  const deletePost = async () => {
    if (!me || !isOwn) return;
    if (!window.confirm("Delete this post? This cannot be undone.")) return;
    const { error } = await supabase.from("posts").delete().eq("id", post.id).eq("user_id", me);
    if (error) { console.error(error); setToast("Could not delete post."); setPanel(null); return; }
    setHidden(true);
    onUpdate?.();
  };

  const submitComment = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    const text = (parentId ? replyText : newComment).trim();
    if (!text || !guardAuth()) return;
    try {
      const { error } = await supabase.from("comments").insert({ post_id: post.id, user_id: me, content: text, parent_id: parentId });
      if (error) throw error;
      await notify(supabase, post.user_id, me!, "comment", post.id);
      if (parentId) { setReplyText(""); setReplyingTo(null); } else setNewComment("");
      await loadComments();
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setToast("Could not post comment.");
    }
  };

  const deleteComment = async (id: string) => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("comments").delete().eq("id", id).eq("user_id", me);
    if (error) { console.error(error); setToast("Could not delete comment."); return; }
    await loadComments();
    onUpdate?.();
  };

  const likeComment = async (commentId: string, liked: boolean) => {
    if (!guardAuth()) return;
    setComments((prev) => prev.map((c) => c.id !== commentId ? c : {
      ...c,
      likes: liked ? (c.likes || []).filter((l: any) => l.user_id !== me) : [...(c.likes || []), { user_id: me, comment_id: commentId }],
    }));
    try {
      const { error } = liked
        ? await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", me)
        : await supabase.from("comment_likes").insert({ comment_id: commentId, user_id: me });
      if (error) throw error;
    } catch (err) {
      console.error(err);
      await loadComments().catch(() => {});
    }
  };

  if (hidden) return null;

  // ---------- Render helpers ----------
  const renderComment = (comment: any, isReply = false): React.ReactNode => {
    const liked = !!comment.likes?.some((l: any) => l.user_id === me);
    const replies = comments.filter((c) => c.parent_id === comment.id);
    return (
      <div key={comment.id} className={`flex items-start gap-3 ${isReply ? "mt-3" : "mt-4"}`}>
        <Avatar url={comment.profiles?.avatar_url} name={comment.profiles?.username} size={32} userId={comment.profiles?.id} username={comment.profiles?.username} />
        <div className="flex-1 min-w-0">
          <Link href={`/user/${comment.profiles?.username}`} className="block font-bold text-sm leading-tight">{comment.profiles?.username}</Link>
          <p className="text-sm break-words text-gray-800 dark:text-gray-200 mt-0.5">{comment.content}</p>
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
            <span>{timeAgo(comment.created_at)}</span>
            {comment.likes?.length > 0 && <span className="font-semibold">{comment.likes.length} {comment.likes.length === 1 ? "like" : "likes"}</span>}
            <button onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)} className="font-semibold hover:text-gray-800 dark:hover:text-gray-200">Reply</button>
            {comment.user_id === me && <button onClick={() => deleteComment(comment.id)} className="font-semibold text-red-500 hover:text-red-600">Delete</button>}
          </div>
          {replyingTo === comment.id && (
            <form onSubmit={(e) => submitComment(e, comment.id)} className="mt-2 flex items-center gap-2">
              <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={`Reply to @${comment.profiles?.username}...`} className="flex-1 min-w-0 bg-transparent border-b border-gray-300 dark:border-gray-700 text-sm py-1 focus:outline-none" autoFocus />
              <button type="submit" disabled={!replyText.trim()} className="text-blue-500 text-sm font-semibold disabled:opacity-50">Post</button>
            </form>
          )}
          {replies.length > 0 && <div className="mt-1 pl-1 border-l border-gray-200 dark:border-gray-800">{replies.map((r) => renderComment(r, true))}</div>}
        </div>
        <button onClick={() => likeComment(comment.id, liked)} aria-label="Like comment" className="shrink-0 p-1 mt-1">
          {liked ? <HeartFilled cls="w-4 h-4 text-red-500" /> : <HeartOutline cls="w-4 h-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" />}
        </button>
      </div>
    );
  };

  const menuItem = "w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800";
  const menuButton = (
    <div className="relative">
      <button data-panel-trigger={post.id} onClick={() => togglePanel("menu")} aria-label="Post options" className="p-2 text-gray-500 hover:text-black dark:hover:text-white rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
      </button>
      {panel === "menu" && (
        <div data-popover={post.id} className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-800 rounded-xl shadow-xl z-[60] py-1 anim-pop">
          {!isOwn && me && (
            <button onClick={() => { toggleFollowUser(post.user_id); setPanel(null); }} className={menuItem}>
              {following.includes(post.user_id) ? `Unfollow @${author.username || "user"}` : `Follow @${author.username || "user"}`}
            </button>
          )}
          <button onClick={() => setPanel("share")} className={menuItem}>Share to...</button>
          <button onClick={copyLink} className={menuItem}>Copy link</button>
          {!isOwn && me && <button onClick={hidePost} className={menuItem}>Not interested</button>}
          {!isOwn && me && <button onClick={reportPost} className={`${menuItem} text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20`}>Report</button>}
          {isOwn && <button onClick={deletePost} className={`${menuItem} text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20`}>Delete post</button>}
        </div>
      )}
    </div>
  );

  const headerRow = (
    <div className="flex items-center gap-2 min-w-0">
      <Link href={`/user/${author.username}`} className="font-semibold text-sm text-gray-900 dark:text-white truncate">@{author.username || "user"}</Link>
      <span className="text-xs text-gray-500 shrink-0">{timeAgo(post.created_at)}</span>
    </div>
  );

  const actionBtn = "flex items-center gap-1.5 hover:opacity-70 transition-all active:scale-90";
  const icon = "w-6 h-6 text-gray-800 dark:text-gray-200";
  const count = "text-sm font-semibold min-w-[0.75rem] text-left";
  const actions = (
    <div className="flex items-center gap-5">
      <div className="flex items-center gap-1.5">
        <button onClick={handleLike} aria-label="Like" className="hover:opacity-70 transition-all active:scale-90">
          {flags.liked ? <HeartFilled cls="w-6 h-6 text-red-500" /> : <HeartOutline cls={icon} />}
        </button>
        <button data-panel-trigger={post.id} onClick={() => flags.likes > 0 && togglePanel("likes")} aria-label="See who liked this" className={count}>{flags.likes}</button>
      </div>

      <button data-panel-trigger={post.id} onClick={() => togglePanel("comments")} aria-label="Comments" className={actionBtn}>
        <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
        <span className={count}>{commentsCount}</span>
      </button>

      <div className="relative flex items-center gap-1.5">
        <button onClick={toggleRepost} aria-label={flags.reposted ? "Undo repost" : "Repost"} className="hover:opacity-70 transition-all active:scale-90">
          <svg className={`w-6 h-6 ${flags.reposted ? "text-green-500" : "text-gray-800 dark:text-gray-200"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
        <button data-panel-trigger={post.id} onClick={() => flags.reposts > 0 && togglePanel("reposts")} aria-label="See who reposted this" className={count}>{flags.reposts}</button>
        {flags.reposted && (
          <button data-panel-trigger={post.id} onClick={() => togglePanel("repostCaption")} aria-label="Add a caption to your repost" title={myCaption ? "Edit your caption" : "Add a caption"} className="p-1 -ml-0.5 rounded-full text-gray-500 hover:text-black dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 13l6.768-6.768a2.5 2.5 0 113.536 3.536L12.536 16.536 8 18l1-5z" /></svg>
          </button>
        )}
        {panel === "repostCaption" && (
          <div data-popover={post.id} className="absolute left-0 top-full mt-2 w-64 bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-800 rounded-xl shadow-xl z-[60] p-3 anim-pop">
            <p className="text-xs font-semibold text-gray-500 mb-2">Caption for your repost</p>
            <textarea value={repostCaption} onChange={(e) => setRepostCaption(e.target.value)} rows={3} maxLength={280} placeholder="Say something about this post..." className="w-full bg-gray-100 dark:bg-[#0f1114] rounded-lg p-2 text-sm outline-none resize-none" autoFocus />
            <div className="flex items-center justify-between mt-2">
              <span className="text-[11px] text-gray-400">{repostCaption.length}/280</span>
              <div className="flex gap-2">
                <button onClick={() => setPanel(null)} className="px-3 py-1.5 text-sm font-semibold text-gray-500">Cancel</button>
                <button onClick={saveCaption} className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-blue-500 text-white hover:bg-blue-600">Save</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!hasMedia && (
        <span className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200" title="Views" aria-label={`${post.views_count || 0} views`}>
          <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          <span className={count}>{post.views_count || 0}</span>
        </span>
      )}
      <button data-panel-trigger={post.id} onClick={() => togglePanel("share")} aria-label="Share" className={actionBtn}>
        <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
      </button>
      <button onClick={handleSave} aria-label="Save" className={`ml-auto ${actionBtn}`}>
        {flags.saved ? (
          <svg className="w-6 h-6 text-black dark:text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M5 3a2 2 0 00-2 2v16l9-4 9 4V5a2 2 0 00-2-2H5z" /></svg>
        ) : (
          <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
        )}
      </button>
    </div>
  );

  // People who reposted, shown with their pictures under the buttons (friends first)
  const reposters = (post.reposts || [])
    .filter((r: any) => r.user_id !== me)
    .map((r: any) => ({ ...r, profiles: first(r.profiles) || {} }))
    .sort((a: any, b: any) => Number(followingIds.includes(b.user_id)) - Number(followingIds.includes(a.user_id)));
  const repostLine = reposters.length > 0 && (
    <button
      data-panel-trigger={post.id}
      onClick={() => togglePanel("reposts")}
      className="mt-2 -ml-1.5 flex items-center gap-2 text-sm text-left max-w-full rounded-full pl-1.5 pr-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-[0.98] transition-all"
    >
      <div className="flex -space-x-2 shrink-0">
        {reposters.slice(0, 3).map((r: any) => (
          <div key={r.id} className="rounded-full border-2 border-white dark:border-[#16181C]"><Avatar url={r.profiles.avatar_url} name={r.profiles.username} size={20} /></div>
        ))}
      </div>
      <span className="truncate">
        Reposted by <span className="font-bold">{reposters[0].profiles.username || "someone"}</span>
        {reposters.length > 1 && <> and <span className="font-bold">{reposters.length - 1} {reposters.length === 2 ? "other" : "others"}</span></>}
      </span>
    </button>
  );

  const q = shareQuery.trim().toLowerCase();
  const sharePeople = [...people]
    .filter((p) => !q || p.username?.toLowerCase().includes(q) || p.display_name?.toLowerCase().includes(q))
    .sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)));

  const byFriendsFirst = (list: any[], idOf: (x: any) => string) =>
    [...list].sort((a, b) => Number(following.includes(idOf(b))) - Number(following.includes(idOf(a))));
  const orderedLikers = byFriendsFirst(likers, (u) => u.id);
  const orderedReposts = byFriendsFirst(repostRows, (r) => r.user_id);

  const panelTitle = panel === "share" ? "Share" : panel === "likes" ? "Likes" : panel === "reposts" ? "Reposts" : "Comments";
  const topLevel = comments.filter((c) => !c.parent_id);

  const personRow = (u: any, showFollow = true) => (
    <div key={u.id} className="flex items-center justify-between py-2 gap-3">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Avatar url={u.avatar_url} name={u.username} size={40} userId={u.id} username={u.username} />
        <Link href={`/user/${u.username}`} className="min-w-0">
          <p className="font-semibold text-sm truncate">{u.username}</p>
          <p className="text-xs text-gray-500 truncate">{u.display_name}</p>
        </Link>
      </div>
      {showFollow && me !== u.id && (
        <button onClick={() => toggleFollowUser(u.id)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold shrink-0 ${following.includes(u.id) ? "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300" : "bg-blue-500 text-white hover:bg-blue-600"}`}>
          {following.includes(u.id) ? "Following" : "Follow"}
        </button>
      )}
    </div>
  );

  return (
    <div ref={cardRef} className="relative w-full max-w-[600px] mx-auto bg-white dark:bg-[#16181C] border-b md:border border-gray-200 dark:border-gray-800 md:rounded-xl shadow-sm flex flex-col">
      {toast && (
        <div className="fixed bottom-24 md:bottom-10 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[120] text-sm font-semibold anim-pop">
          {toast}
        </div>
      )}

      {hasMedia ? (
        <>
          <div className="flex items-center gap-3 px-4 pt-3 pb-2">
            <Avatar url={author.avatar_url} name={author.username} size={32} userId={post.user_id} username={author.username} />
            <div className="flex-1 min-w-0">{headerRow}</div>
            {menuButton}
          </div>
          {post.content && (
            <div className="px-4 pb-2 text-sm text-gray-800 dark:text-gray-100">
              <p className={`whitespace-pre-wrap break-words ${captionOpen ? "" : "line-clamp-2"}`}>{post.content}</p>
              {!captionOpen && ((post.content || "").length > 220 || ((post.content || "").match(/\n/g) || []).length > 3) && <button onClick={() => setCaptionOpen(true)} className="text-gray-500 font-semibold">more</button>}
            </div>
          )}

          <div className="relative select-none group">
            <div
              ref={scrollerRef}
              style={{ aspectRatio: ratio }}
              className="post-media flex w-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory no-scrollbar overscroll-x-contain touch-pan-x bg-black/5 dark:bg-black"
              onScroll={(e) => {
                const el = e.currentTarget;
                setImgIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {images.map((src, i) => (
                <div key={i} onClick={handleDoubleTap} className="relative w-full h-full shrink-0 snap-center snap-always overflow-hidden">
                  {isVideoUrl(src) ? (
                    <video src={src} controls playsInline onLoadedMetadata={(e) => i === 0 && fitRatio(e.currentTarget.videoWidth, e.currentTarget.videoHeight)} className="absolute inset-0 w-full h-full object-cover bg-black" />
                  ) : (
                    <img src={src} alt="Post media" draggable={false} onLoad={(e) => i === 0 && fitRatio(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                </div>
              ))}
            </div>
            {images.length > 1 && imgIndex > 0 && (
              <button onClick={() => scrollerRef.current?.scrollBy({ left: -(scrollerRef.current?.clientWidth || 0), behavior: "smooth" })} aria-label="Previous image" className="hidden md:flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100 absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 backdrop-blur-sm transition-all">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg>
              </button>
            )}
            {images.length > 1 && imgIndex < images.length - 1 && (
              <button onClick={() => scrollerRef.current?.scrollBy({ left: scrollerRef.current?.clientWidth || 0, behavior: "smooth" })} aria-label="Next image" className="hidden md:flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100 absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 backdrop-blur-sm transition-all">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
              </button>
            )}
            {images.length > 1 && (
              <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
                {dots.map((d) => <span key={d.i} className={`rounded-full transition-all ${d.small ? "w-1 h-1" : "w-1.5 h-1.5"} ${d.i === imgIndex ? "bg-white" : "bg-white/50"}`} />)}
              </div>
            )}
          </div>

          <div className="px-4 pt-3 pb-3">
            {actions}
            {repostLine}
          </div>
        </>
      ) : (
        // Text only posts: small picture beside the username, text below
        <>
          <div className="flex items-center gap-3 px-4 pt-3 pb-1">
            <Avatar url={author.avatar_url} name={author.username} size={32} userId={post.user_id} username={author.username} />
            <div className="flex-1 min-w-0">{headerRow}</div>
            {menuButton}
          </div>
          {post.content && (
            <div className="px-4 pt-1 pb-3 text-[15px] text-gray-900 dark:text-gray-100">
              <p className={`whitespace-pre-wrap break-words ${captionOpen ? "" : "line-clamp-6"}`}>{post.content}</p>
              {!captionOpen && ((post.content || "").length > 220 || ((post.content || "").match(/\n/g) || []).length > 3) && <button onClick={() => setCaptionOpen(true)} className="text-gray-500 font-semibold text-sm">Show more</button>}
            </div>
          )}
          <div className="px-4 pb-3">
            {actions}
            {repostLine}
          </div>
        </>
      )}

      {/* Likes, comments, reposts and share popup */}
      {panel && SIDE_PANELS.includes(panel) && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[90] md:hidden anim-fade" />
          <div
            data-popover={post.id}
            className="fixed inset-x-0 bottom-0 h-[65vh] md:inset-x-auto md:bottom-auto md:top-24 md:right-5 md:w-[380px] md:h-[440px] md:max-h-[70vh] z-[100] bg-white dark:bg-[#16181C] rounded-t-2xl md:rounded-2xl md:border md:border-gray-200 md:dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col anim-sheet"
          >
            <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <h2 className="font-bold text-base text-center flex-1">{panelTitle}</h2>
              <button onClick={() => setPanel(null)} aria-label="Close" className="text-gray-500 hover:text-black dark:hover:text-white p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 no-scrollbar">
              {loadingPanel ? (
                <div className="text-center text-gray-500 text-sm mt-10">Loading...</div>
              ) : panel === "share" ? (
                <div>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <button onClick={copyLink} className="flex flex-col items-center gap-2">
                      <div className="w-11 h-11 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg></div>
                      <span className="text-xs font-semibold">Copy link</span>
                    </button>
                    <button onClick={shareWhatsApp} className="flex flex-col items-center gap-2">
                      <div className="w-11 h-11 rounded-full bg-green-100 text-green-600 flex items-center justify-center font-bold">W</div>
                      <span className="text-xs font-semibold">WhatsApp</span>
                    </button>
                    {typeof navigator !== "undefined" && "share" in navigator && (
                      <button onClick={shareNative} className="flex flex-col items-center gap-2">
                        <div className="w-11 h-11 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">...</div>
                        <span className="text-xs font-semibold">More</span>
                      </button>
                    )}
                  </div>
                  <input value={shareQuery} onChange={(e) => setShareQuery(e.target.value)} placeholder="Search people" className="w-full bg-gray-100 dark:bg-[#0f1114] rounded-xl px-3 py-2 text-sm outline-none mb-2" />
                  {sharePeople.length === 0 ? (
                    <p className="text-center text-gray-500 text-sm mt-6">No people found.</p>
                  ) : sharePeople.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-2 gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar url={p.avatar_url} name={p.username} size={40} userId={p.id} username={p.username} />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{p.username}</p>
                          <p className="text-xs text-gray-500 truncate">{p.display_name}</p>
                        </div>
                      </div>
                      <button onClick={() => sendToUser(p)} disabled={sentTo.includes(p.id)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold shrink-0 ${sentTo.includes(p.id) ? "bg-gray-100 dark:bg-gray-800 text-gray-500" : "bg-blue-500 text-white hover:bg-blue-600"}`}>
                        {sentTo.includes(p.id) ? "Sent" : "Send"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : panel === "likes" ? (
                likers.length === 0 ? (
                  <div className="text-center text-gray-500 text-sm mt-10">No likes yet.</div>
                ) : (
                  <>
                    {orderedLikers.some((u) => following.includes(u.id)) && <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">People you follow</p>}
                    {orderedLikers.filter((u) => following.includes(u.id)).map((u) => personRow(u))}
                    {orderedLikers.some((u) => following.includes(u.id)) && orderedLikers.some((u) => !following.includes(u.id)) && <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-3 mb-1">Everyone else</p>}
                    {orderedLikers.filter((u) => !following.includes(u.id)).map((u) => personRow(u))}
                  </>
                )
              ) : panel === "reposts" ? (
                orderedReposts.length === 0 ? (
                  <div className="text-center text-gray-500 text-sm mt-10">No reposts yet.</div>
                ) : (
                  orderedReposts.map((r) => {
                    const liked = r.likes.some((l: any) => l.user_id === me);
                    return (
                      <div key={r.id} className="py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
                        <div className="flex gap-3">
                          <Avatar url={r.profiles?.avatar_url} name={r.profiles?.username} size={36} userId={r.profiles?.id} username={r.profiles?.username} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm">
                              <Link href={`/user/${r.profiles?.username}`} className="font-bold">{r.profiles?.username}</Link>
                              {following.includes(r.user_id) && <span className="ml-2 text-[10px] font-semibold text-blue-500">FRIEND</span>}
                              <span className="text-xs text-gray-500 ml-2">{timeAgo(r.created_at)}</span>
                            </p>
                            {r.caption ? <p className="text-sm mt-0.5 break-words">{r.caption}</p> : <p className="text-sm mt-0.5 text-gray-500">Reposted this</p>}
                            <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-500">
                              <button onClick={() => toggleRepostLike(r)} className="flex items-center gap-1 font-semibold">
                                {liked ? <HeartFilled cls="w-4 h-4 text-red-500" /> : <HeartOutline cls="w-4 h-4" />}
                                {r.likes.length > 0 && <span>{r.likes.length}</span>}
                              </button>
                              <button onClick={() => { setReplyRepostId(replyRepostId === r.id ? null : r.id); setRepostReplyText(""); }} className="font-semibold hover:text-gray-800 dark:hover:text-gray-200">Reply</button>
                            </div>
                            {r.replies.map((rep: any) => (
                              <div key={rep.id} className="flex gap-2 mt-2">
                                <Avatar url={rep.profiles?.avatar_url} name={rep.profiles?.username} size={24} userId={rep.profiles?.id} username={rep.profiles?.username} />
                                <p className="text-sm break-words min-w-0"><span className="font-bold mr-1">{rep.profiles?.username}</span>{rep.content}</p>
                              </div>
                            ))}
                            {replyRepostId === r.id && (
                              <form onSubmit={(e) => submitRepostReply(e, r)} className="mt-2 flex items-center gap-2">
                                <input value={repostReplyText} onChange={(e) => setRepostReplyText(e.target.value)} placeholder={`Reply to @${r.profiles?.username}...`} className="flex-1 min-w-0 bg-transparent border-b border-gray-300 dark:border-gray-700 text-sm py-1 focus:outline-none" autoFocus />
                                <button type="submit" disabled={!repostReplyText.trim()} className="text-blue-500 text-sm font-semibold disabled:opacity-50">Send</button>
                              </form>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )
              ) : topLevel.length === 0 ? (
                <div className="text-center text-gray-500 text-sm mt-10">No comments yet. Start the conversation.</div>
              ) : (
                topLevel.map((c) => renderComment(c))
              )}
            </div>

            {panel === "comments" && (
              <div className="p-3 border-t border-gray-200 dark:border-gray-800 shrink-0">
                <form onSubmit={(e) => submitComment(e, null)} className="flex items-center gap-2">
                  <input value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Add a comment..." className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder-gray-500 text-gray-900 dark:text-white py-2" />
                  <button type="submit" disabled={!newComment.trim()} className="text-blue-500 font-semibold text-sm disabled:opacity-50 hover:text-blue-700">Post</button>
                </form>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

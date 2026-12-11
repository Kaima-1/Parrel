"use client";
import RichCaption from "@/components/ui/RichCaption";
import { useSheetDrag } from "@/components/ui/BottomSheet";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUrl } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import ActionOverlay, { OverlayAction } from "@/components/ui/ActionOverlay";
import FloatingMenu from "@/components/ui/FloatingMenu";
import { useAttachedProduct } from "@/lib/postProducts";
import { formatPrice } from "@/lib/format";
import PostMenu, { PostMenuItem } from "@/features/feed/components/PostMenu";
import LongPressArea from "@/components/ui/LongPressArea";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import ShareModal from "@/components/ui/ShareModal";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import dynamic from "next/dynamic";
import { recordEmoji } from "@/lib/emojiStore";
import { MENU_CARD, MENU_DANGER, MENU_ITEM } from "@/components/ui/menuStyles";
const EmojiTray = dynamic(() => import("@/components/ui/EmojiTray"), { ssr: false });
import FollowPill from "@/components/ui/FollowPill";
import { EMPTY_IDS, getOrCreateConversation, isVideoUrl, notify, setFollow } from "@/lib/social";
import PostVideo from "@/components/media/PostVideo";
import CachedImage from "@/components/ui/CachedImage";
import MediaViewer from "@/components/media/MediaViewer";
import { formatCount, recordView, registerPost, toFeedPost } from "@/lib/mediaFeed";
import { confirmAsk, confirmUnfollow } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";
import Toast from "@/components/ui/Toast";

type PanelType = "likes" | "comments" | "share" | "reposts" | "menu" | "repostCaption";
const SIDE_PANELS: PanelType[] = ["likes", "comments", "share", "reposts"];

interface PostCardProps {
  post: any;
  currentUser: { id: string } | null;
  onUpdate?: () => void;
  followingIds?: string[];
  /** @deprecated Story rings now come from StoriesProvider. Kept so older callers still compile. */
  storyUserIds?: string[];
  /** Shown in repost feeds for text posts: the reposter, their comment and when they reposted */
  /** Drop the card frame when a parent already draws it (profile timeline) */
  bare?: boolean;
  quote?: { reposterId: string; reposterName: string; reposterAvatar?: string | null; caption?: string | null; at?: string };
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
const HeartOutline = ({ cls, sw = 1.5 }: { cls: string; sw?: number }) => (
  <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={sw} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
);

export default function PostCard({ post, currentUser, onUpdate, followingIds = EMPTY_IDS, quote, bare }: PostCardProps) {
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
  const [undoHide, setUndoHide] = useState(false);
  // The full screen viewer can hide or bring back a post too
  useEffect(() => {
    const hide = (e: Event) => { if ((e as CustomEvent).detail === post.id) setHidden(true); };
    const show = (e: Event) => { if ((e as CustomEvent).detail === post.id) setHidden(false); };
    window.addEventListener("parrel:post-hidden", hide);
    window.addEventListener("parrel:post-restored", show);
    return () => { window.removeEventListener("parrel:post-hidden", hide); window.removeEventListener("parrel:post-restored", show); };
  }, [post.id]);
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
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  const [myProfile, setMyProfile] = useState<any>(null);
  const [commentMenu, setCommentMenu] = useState<{ comment: any; anchor?: { top: number; left: number; bottom: number; right: number } } | null>(null);
  const [shareCommentId, setShareCommentId] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [repostRows, setRepostRows] = useState<any[]>([]);
  const [repostCaption, setRepostCaption] = useState("");
  const [viewer, setViewer] = useState<{ index: number } | null>(null);
  const tapTimer = useRef<any>(null);
  const [repostAnchor, setRepostAnchor] = useState<{ top: number; left: number; bottom: number; right: number } | null>(null);
  const [replyAnchor, setReplyAnchor] = useState<{ top: number; left: number; bottom: number; right: number } | null>(null);
  const [pinned, setPinned] = useState(!!post.pinned_at);
  useEffect(() => setPinned(!!post.pinned_at), [post.pinned_at]);
  const [repostMenu, setRepostMenu] = useState<any | null>(null);
  const [replyMenu, setReplyMenu] = useState<{ reply: any; repost: any } | null>(null);
  const pendingRepost = useRef<Promise<unknown> | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  // All slides share one frame sized from the first photo, so mixed shapes never leave gaps
  const [ratio, setRatio] = useState(1);
  const fitRatio = (w: number, h: number) => { if (w && h) setRatio(Math.min(1.91, Math.max(0.8, w / h))); };
  const [replyRepostId, setReplyRepostId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [likePop, setLikePop] = useState(0);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [repostScope, setRepostScope] = useState<"friends" | "all">("friends");
  const commentInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (panel !== "comments") setEmojiOpen(false); }, [panel]);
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
  if (hasMedia) {
    registerPost(toFeedPost(post));
  }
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

  // My own picture next to the comment box
  useEffect(() => {
    if (panel !== "comments" || !me || myProfile) return;
    supabase.from("profiles").select("avatar_url, username").eq("id", me).maybeSingle().then(({ data }) => setMyProfile(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel, me]);

  // Count a view once a post has been on screen for a moment (once per person per day on the server)
  useEffect(() => {
    const el = cardRef.current;
    if (!el || recordedViews.has(post.id)) return;
    let timer: any;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !recordedViews.has(post.id)) {
        timer = setTimeout(() => {
          recordedViews.add(post.id);
          recordView(supabase, post.id, me || null);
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

  // Tapping or clicking anywhere outside the open popup closes it (the dimmed backdrop does the same on phones)
  // (paused while a comment menu or the share sheet is on top, so taps there are never swallowed)
  const panelRef = useRef<HTMLDivElement>(null);
  const panelBackdropRef = useRef<HTMLDivElement>(null);
  useSheetDrag(panelRef, panelBackdropRef, () => setPanel(null), !!panel && SIDE_PANELS.includes(panel));
  useOutsideDismiss(
    !!panel && !commentMenu && !shareCommentId && !repostMenu && !replyMenu,
    (t) => !!(t.closest?.(`[data-popover="${post.id}"]`) || t.closest?.(`[data-panel-trigger="${post.id}"]`)),
    () => setPanel(null),
  );

  // Make room for the side popup so the post and the popup are both fully visible
  // Desktop: the popup sits right beside the post (clamped to the screen), nothing else moves
  const [panelPos, setPanelPos] = useState({ left: 0, top: 0 });
  useEffect(() => {
    if (!panel || !SIDE_PANELS.includes(panel)) return;
    const r = cardRef.current?.getBoundingClientRect();
    if (!r) return;
    // Guard against invalid DOMRect values (can be NaN/Infinity during hydration or resize)
    if (!isFinite(r.right) || !isFinite(r.top)) return;
    const w = 380, h = 440;
    setPanelPos({
      left: Math.max(12, Math.min(r.right + 16, window.innerWidth - w - 12)),
      top: Math.max(12, Math.min(r.top, window.innerHeight - h - 12)),
    });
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
  // Every tap changes the heart at once. The server is brought up to date in the background, and extra taps while it is busy are
  // never dropped: the last tap decides where it ends up.
  const likeWanted = useRef(false);
  const handleLike = () => {
    if (!guardAuth()) return;
    const was = busy.current ? likeWanted.current : flags.liked;
    if (was) haptics.tap(); else { haptics.like(); setLikePop((n) => n + 1); }
    setFlags((f) => ({ ...f, liked: !was, likes: f.likes + (was ? -1 : 1) }));
    likeWanted.current = !was;
    if (busy.current) return;
    busy.current = true;
    void (async () => {
      let confirmed = was;
      try {
        while (confirmed !== likeWanted.current) {
          const target = likeWanted.current;
          if (target) {
            const { error } = await supabase.from("likes").insert({ post_id: post.id, user_id: me });
            if (error) throw error;
            void notify(supabase, post.user_id, me!, "like", post.id);
          } else {
            const { error } = await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", me);
            if (error) throw error;
          }
          confirmed = target;
        }
        onUpdate?.();
      } catch (err) {
        console.error(err);
        likeWanted.current = confirmed;
        setFlags((f) => ({ ...f, liked: confirmed, likes: f.likes + (f.liked === confirmed ? 0 : confirmed ? 1 : -1) }));
        setToast("Could not update like.");
      } finally {
        busy.current = false;
      }
    })();
  };

  // Tap media: opens the preview right away
  const handleMediaTap = (i: number) => {
    haptics.tap();
    setViewer({ index: i });
  };

  const handleSave = async () => {
    if (!guardAuth()) return;
    haptic(8);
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
    haptic(14);
    setFlags((f) => ({ ...f, reposted: true, reposts: f.reposts + 1 }));
    // Like TikTok: right after reposting, a text box opens so a caption can be added (or skipped)
    setPanel(caption === undefined ? "repostCaption" : null);
    try {
      const run = (async () => { const { error } = await supabase.from("reposts").insert({ post_id: post.id, user_id: me, caption: caption?.trim() || null }); if (error) throw error; })();
      pendingRepost.current = run.catch(() => {});
      await run;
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
      await pendingRepost.current;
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

  const togglePin = async () => {
    if (!guardAuth()) return;
    setPanel(null);
    const next = !pinned;
    try {
      if (next) {
        const { count: pins } = await supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me).not("pinned_at", "is", null);
        if ((pins || 0) >= 3) { setToast("You can pin up to 3 posts."); return; }
      }
      const { error } = await supabase.from("posts").update({ pinned_at: next ? new Date().toISOString() : null }).eq("id", post.id).eq("user_id", me);
      if (error) throw error;
      setPinned(next);
      setToast(next ? "Pinned to your profile" : "Unpinned");
      window.dispatchEvent(new Event("parrel:post-pinned"));
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setToast("Could not update pin. Has migration 090 been run?");
    }
  };

  const deleteMyCaption = async () => {
    if (!guardAuth()) return;
    try {
      const { error } = await supabase.from("reposts").update({ caption: null }).eq("post_id", post.id).eq("user_id", me);
      if (error) throw error;
      setMyCaption("");
      setToast("Caption removed");
      await loadReposts().catch(() => {});
      onUpdate?.();
    } catch (err) {
      console.error(err);
      setToast("Could not remove caption.");
    }
  };

  const deleteRepostReply = async (id: string) => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("repost_replies").delete().eq("id", id).eq("user_id", me);
    if (error) { console.error(error); setToast("Could not delete reply."); return; }
    await loadReposts().catch(() => {});
  };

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
      await (navigator as any).share({ title: "Parrel post", url: postUrl });
      setPanel(null);
    } catch {
      /* user cancelled */
    }
  };

  const toggleFollowUser = async (targetId: string, name?: string) => {
    if (targetId === me || !guardAuth()) return;
    const was = following.includes(targetId);
    // Unfollowing always asks first
    if (was && !(await confirmUnfollow(name || (targetId === post.user_id ? author.username : undefined)))) return;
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

  // Not interested takes the post out of the feed (with an Undo), Interested brings it back
  const hidePost = async () => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("hidden_posts").insert({ user_id: me, post_id: post.id });
    if (error && error.code !== "23505") { console.error(error); setToast("Could not hide post."); setPanel(null); return; }
    setPanel(null);
    setHidden(true);
    setUndoHide(true);
  };
  const showPost = async () => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("hidden_posts").delete().eq("user_id", me).eq("post_id", post.id);
    if (error) { console.error(error); setToast("Could not update this. Try again."); return; }
    setHidden(false);
    setUndoHide(false);
    setPanel(null);
    setToast("Got it, you will see more like this");
  };

  const deletePost = async () => {
    if (!me || !isOwn) return;
    if (!(await confirmAsk({ title: "Delete this post?", body: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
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

  // ---------- Render helpers ----------
  const reportComment = async (c: any) => {
    if (!guardAuth()) return;
    const { error } = await supabase.from("comment_reports").insert({ comment_id: c.id, reporter_id: me!, reason: "reported" });
    if (error && error.code !== "23505") { console.error(error); setToast("Could not report this comment."); return; }
    setToast("Thanks, we will review this comment.");
  };

  // The actions a comment offers (hover menu on desktop, press and hold on phones)
  const commentActions = (c: any): OverlayAction[] => {
    const isTop = !c.parent_id;
    const replyCount = isTop ? descendants(c.id).length : 0;
    const list: OverlayAction[] = [
      { label: "Reply", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6", onClick: () => setReplyingTo(c.id) },
      { label: "Share", icon: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8", onClick: () => setShareCommentId(c.id) },
      { label: "Copy text", icon: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z", onClick: () => { navigator.clipboard?.writeText(c.content).then(() => setToast("Copied")).catch(() => {}); } },
    ];
    if (isTop && replyCount > 0) {
      const open = !!openReplies[c.id];
      list.push({ label: open ? "Hide replies" : "Show replies", icon: open ? "M4 14h6v6m10-10h-6V4m0 6l7-7M3 21l7-7" : "M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4", onClick: () => setOpenReplies((o) => ({ ...o, [c.id]: !open })) });
    }
    if (c.user_id === me) list.push({ label: "Delete", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => deleteComment(c.id) });
    else list.push({ label: "Report", danger: true, icon: "M12 9v2m0 4h.01M5.062 19h13.876c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.722 3z", onClick: () => reportComment(c) });
    return list;
  };

  // Replies are flattened under their top level comment, like YouTube
  const descendants = (rootId: string) => {
    const out: any[] = [];
    const walk = (pid: string) => comments.filter((c) => c.parent_id === pid).forEach((c) => { out.push(c); walk(c.id); });
    walk(rootId);
    return out.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  };

  const renderComment = (comment: any, isReply = false, parentName?: string): React.ReactNode => {
    const liked = !!comment.likes?.some((l: any) => l.user_id === me);
    // A like from the post's creator gets a special badge, like TikTok
    const creatorLiked = !!comment.likes?.some((l: any) => l.user_id === post.user_id);
    const isCreator = comment.user_id === post.user_id;
    return (
      <div key={comment.id} id={`comment-${comment.id}`} className={`group/c flex items-start gap-3 ${isReply ? "mt-3" : "mt-4"}`}>
        <Avatar url={comment.profiles?.avatar_url} name={comment.profiles?.username} size={isReply ? 28 : 32} userId={comment.profiles?.id} username={comment.profiles?.username} />
        <div className="flex-1 min-w-0">
        <LongPressArea onLongPress={() => setCommentMenu({ comment })} className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Link href={`/user/${comment.profiles?.username}`} className="font-bold text-sm leading-tight truncate">{comment.profiles?.username}</Link>
            {isCreator && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-500 text-white leading-none">Creator</span>}
            <span className="text-xs text-gray-500 shrink-0">{timeAgo(comment.created_at)}</span>
          </div>
          <p className="text-sm break-words text-gray-800 dark:text-gray-200 mt-0.5">
            {parentName && <span className="text-blue-500 font-semibold">@{parentName} </span>}
            {comment.content}
          </p>
          <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
            {comment.likes?.length > 0 && <span className="font-semibold">{comment.likes.length} {comment.likes.length === 1 ? "like" : "likes"}</span>}
            {creatorLiked && (
              <span className="relative inline-flex" title="Liked by the creator" aria-label="Liked by the creator">
                <Avatar url={author.avatar_url} name={author.username} size={20} />
                <span className="absolute -bottom-1 -right-1.5 w-3.5 h-3.5 rounded-full bg-white dark:bg-[#0A084B] flex items-center justify-center"><HeartFilled cls="w-3 h-3 text-red-500" /></span>
              </span>
            )}
            <button onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)} className="font-semibold hover:text-gray-800 dark:hover:text-gray-200">Reply</button>
          </div>
        </LongPressArea>
          {replyingTo === comment.id && (
            <form onSubmit={(e) => submitComment(e, comment.id)} className="mt-2 flex items-center gap-2">
              <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={`Reply to @${comment.profiles?.username}...`} className="flex-1 min-w-0 bg-transparent border-b border-gray-300 dark:border-gray-700 text-sm py-1 focus:outline-none" autoFocus />
              <button type="submit" disabled={!replyText.trim()} className="text-blue-500 text-sm font-semibold disabled:opacity-50">Post</button>
            </form>
          )}
          {!isReply && (() => {
            const replies = descendants(comment.id);
            if (replies.length === 0) return null;
            const creatorReplies = replies.filter((r) => r.user_id === post.user_id);
            const hiddenCount = replies.length - creatorReplies.length;
            const open = !!openReplies[comment.id];
            const shown = open ? replies : creatorReplies;
            const nameOf = (r: any) => comments.find((c) => c.id === r.parent_id && c.id !== comment.id)?.profiles?.username;
            return (
              <div className="mt-1">
                {hiddenCount > 0 && (
                  <button onClick={() => setOpenReplies((o) => ({ ...o, [comment.id]: !open }))} className="flex items-center gap-2 text-sm font-semibold text-blue-500 hover:text-blue-600 py-1">
                    <span className="w-6 h-px bg-gray-300 dark:bg-gray-700" />
                    {open ? "Hide replies" : `View ${hiddenCount} ${hiddenCount === 1 ? "reply" : "replies"}`}
                    <svg className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </button>
                )}
                {shown.length > 0 && <div className="border-l-2 border-gray-200 dark:border-gray-800 pl-3 ml-1">{shown.map((r) => renderComment(r, true, nameOf(r)))}</div>}
              </div>
            );
          })()}
        </div>
        <div className="shrink-0 flex items-center gap-0.5 mt-0.5">
          <button
            onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCommentMenu({ comment, anchor: { top: r.top, left: r.left, bottom: r.bottom, right: r.right } }); }}
            aria-label="Comment actions"
            className="hidden md:flex p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 opacity-0 group-hover/c:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
          </button>
          <button onClick={() => likeComment(comment.id, liked)} aria-label="Like comment" className="p-1">
            {liked ? <HeartFilled cls="w-4 h-4 text-red-500" /> : <HeartOutline cls="w-4 h-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" />}
          </button>
        </div>
      </div>
    );
  };

  const attached = useAttachedProduct(post.id);
  const productLink = attached ? (
    <Link href={`/product/${attached.id}`} className="mb-2 inline-flex items-center justify-center h-9 px-5 rounded-full bg-[var(--accent)] text-white text-[14px] font-bold press shadow-sm">
      View product
    </Link>
  ) : null;
  const menuItem = MENU_ITEM;
  // Same options as the video preview: Interested, Not interested, Report (Playback only exists in the preview).
  // Save and Share are already buttons on the card, and the name and picture open the profile.
  // The same list the video preview offers (minus Playback). No Follow or Unfollow, no Copy link (it lives in the share tray).
  const saveItem: PostMenuItem = { label: flags.saved ? "Unsave post" : "Save post", onClick: handleSave };
  const postMenuItems: PostMenuItem[] = isOwn
    ? [
        { label: "Edit post", onClick: () => router.push(`/post/${post.id}/edit`) },
        saveItem,
        { label: pinned ? "Unpin from profile" : "Pin to profile", onClick: togglePin },
        { label: "Delete post", onClick: deletePost, danger: true },
      ]
    : [
        saveItem,
        ...(following.includes(post.user_id) ? [] : [{ label: "Interested", onClick: showPost }]),
        { label: "Not interested", onClick: hidePost },
        { label: "Report", onClick: reportPost, danger: true },
      ];
  const menuButton = (
    <div className="relative">
      <button data-panel-trigger={post.id} onClick={() => togglePanel("menu")} aria-label="Post options" className="p-2 text-gray-500 hover:text-black dark:hover:text-white rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
      </button>
      {panel === "menu" && <PostMenu postId={post.id} items={postMenuItems} onClose={() => setPanel(null)} />}
    </div>
  );

  const headerRow = (
    <div className="flex items-center gap-2 min-w-0">
      <Link href={`/user/${author.username}`} className="font-extrabold text-[15px] text-gray-900 dark:text-white truncate">@{author.username || "user"}</Link>
      <span className="text-[13px] font-medium text-gray-500 shrink-0">{timeAgo(post.created_at)}</span>
      {post.location && <span className="text-[13px] font-medium text-gray-500 truncate">· {post.location}</span>}
    </div>
  );

  // Instagram style: the buttons sit together on the left, the count only shows when there is something to count,
  // and the bookmark sits alone on the right. The view count is a small grey line right under the buttons.
  const actionBtn = "flex items-center gap-1 press min-h-[40px] min-w-[36px]";
  const icon = "w-[25px] h-[25px] text-gray-900 dark:text-gray-100";
  const count = "text-[14px] font-bold text-left tabular-nums whitespace-nowrap leading-none";
  const viewCount = post.views_count || 0;
  const actions = (
    <div className="w-full">
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-3.5">
          <div className="flex items-center">
            <button onClick={handleLike} aria-label={flags.liked ? "Unlike" : "Like"} aria-pressed={flags.liked} className="press min-h-[40px] min-w-[34px] flex items-center">
              <span key={likePop} className={`relative inline-flex ${flags.liked && likePop > 0 ? "anim-heart" : ""}`}>
                {flags.liked && likePop > 0 && <span className="heart-ring absolute inset-0 rounded-full bg-red-500/35" />}
                {flags.liked ? <HeartFilled cls="w-[25px] h-[25px] text-red-500" /> : <HeartOutline cls={icon} sw={2.1} />}
              </span>
            </button>
            {flags.likes > 0 && !(post.hide_like_count && !isOwn) && <button data-panel-trigger={post.id} onClick={() => togglePanel("likes")} aria-label="See who liked this" className={`${count} -ml-0.5 pr-1 min-h-[40px]`}><span key={flags.likes} className="inline-block anim-count">{formatCount(flags.likes)}</span></button>}
          </div>

          <button data-panel-trigger={post.id} onClick={() => togglePanel("comments")} aria-label="Comments" className={actionBtn}>
            <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
            {commentsCount > 0 && <span className={count}>{formatCount(commentsCount)}</span>}
          </button>

          {!post.reposts_off && (
            <div className="relative flex items-center">
              <button onClick={toggleRepost} aria-label={flags.reposted ? "Undo repost" : "Repost"} className="press min-h-[40px] min-w-[34px] flex items-center">
                <svg className={`w-[25px] h-[25px] ${flags.reposted ? "text-green-500" : "text-gray-900 dark:text-gray-100"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
              </button>
              {flags.reposts > 0 && !(post.hide_share_count && !isOwn) && <button data-panel-trigger={post.id} onClick={() => togglePanel("reposts")} aria-label="See who reposted this" className={`${count} -ml-0.5 pr-1 min-h-[40px]`}>{formatCount(flags.reposts)}</button>}
            </div>
          )}

          <button onClick={() => { haptics.tap(); setShareOpen(true); }} aria-label="Share" className={actionBtn}>
            <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
          </button>
        </div>

        <button onClick={handleSave} aria-label={flags.saved ? "Remove from saved" : "Save"} className={actionBtn}>
          {flags.saved ? (
            <svg className="w-[25px] h-[25px] text-gray-900 dark:text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M5 3a2 2 0 00-2 2v16l9-4 9 4V5a2 2 0 00-2-2H5z" /></svg>
          ) : (
            <svg className={icon} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
          )}
        </button>
      </div>
      <p className="text-[12px] font-medium text-gray-500 -mt-0.5 pl-0.5" aria-label={`${viewCount} views`}>{formatCount(viewCount)} {viewCount === 1 ? "view" : "views"}</p>
    </div>
  );

  // TikTok style repost bar under the buttons: friends' faces and a pill saying how many reposted.
  // "Friends" are the people you follow. Tapping the pill opens the repost popup (it works like the comments popup).
  const friendSet = new Set<string>([...following, ...followingIds]);
  const friendReposts = (post.reposts || [])
    .filter((r: any) => friendSet.has(r.user_id) || r.user_id === me)
    .map((r: any) => ({ ...r, profiles: first(r.profiles) || {} }))
    .sort((a: any, b: any) => Number(b.user_id === me) - Number(a.user_id === me));
  const repostLine = friendReposts.length > 0 && (
    <div className="relative mt-2 flex items-center gap-2 min-h-[44px]">
      <button
        data-panel-trigger={post.id}
        onClick={() => togglePanel("reposts")}
        aria-label={`${friendReposts.length} friends reposted. See who`}
        className="flex items-center gap-2 h-11 rounded-full pl-1.5 pr-4 bg-gray-100 dark:bg-white/10 active:scale-[0.98] transition-transform max-w-full min-w-0"
      >
        <span className="flex -space-x-2 shrink-0">
          {friendReposts.slice(0, 3).map((r: any) => (
            <span key={r.id} className="rounded-full border-2 border-gray-100 dark:border-[#191947] block"><Avatar url={r.profiles.avatar_url} name={r.profiles.username} size={30} /></span>
          ))}
        </span>
        <span className="text-[14px] font-bold whitespace-nowrap">{friendReposts.length} reposted</span>
      </button>
    </div>
  );

  const q = shareQuery.trim().toLowerCase();
  const sharePeople = [...people]
    .filter((p) => !q || p.username?.toLowerCase().includes(q) || p.display_name?.toLowerCase().includes(q))
    .sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)));

  const byFriendsFirst = (list: any[], idOf: (x: any) => string) =>
    [...list].sort((a, b) => Number(following.includes(idOf(b))) - Number(following.includes(idOf(a))));
  const orderedLikers = byFriendsFirst(likers, (u) => u.id);
  const copyText = (t: string) => { navigator.clipboard?.writeText(t).then(() => setToast("Copied")).catch(() => {}); };

  // Press and hold a repost: reply, like and copy for everyone. Your own repost can also be edited or deleted.
  const repostActions = (r: any): OverlayAction[] => {
    const own = r.user_id === me;
    const liked = r.likes.some((l: any) => l.user_id === me);
    const list: OverlayAction[] = [
      { label: "Reply", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6", onClick: () => { setReplyRepostId(r.id); setRepostReplyText(""); } },
      { label: liked ? "Unlike" : "Like", icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z", onClick: () => toggleRepostLike(r) },
    ];
    if (r.caption) list.push({ label: "Copy text", icon: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z", onClick: () => copyText(r.caption) });
    if (own) {
      list.push({ label: r.caption ? "Edit caption" : "Add caption", icon: "M15.232 5.232l3.536 3.536M9 13l6.768-6.768a2.5 2.5 0 113.536 3.536L12.536 16.536 8 18l1-5z", onClick: () => setPanel("repostCaption") });
      if (r.caption) list.push({ label: "Delete", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: deleteMyCaption });
      list.push({ label: "Remove repost", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: undoRepost });
    }
    return list;
  };

  // Press and hold a reply: reply back, copy, and delete your own
  const replyActions = (rep: any, r: any): OverlayAction[] => {
    const list: OverlayAction[] = [
      { label: "Reply", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6", onClick: () => { setReplyRepostId(r.id); setRepostReplyText(`@${rep.profiles?.username || ""} `); } },
      { label: "Copy text", icon: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z", onClick: () => copyText(rep.content) },
    ];
    if (rep.user_id === me) list.push({ label: "Delete reply", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => deleteRepostReply(rep.id) });
    return list;
  };

  const orderedAllReposts = byFriendsFirst(repostRows, (r) => r.user_id);
  const orderedReposts = orderedAllReposts.filter((r) => friendSet.has(r.user_id) || r.user_id === me);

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
        <FollowPill size="sm" on={following.includes(u.id)} onClick={() => toggleFollowUser(u.id, u.username)} />
      )}
    </div>
  );

  // Everything above is hooks, so hiding the card here can never change the order of hooks
  if (hidden) return undoHide ? <Toast text="Hidden from your feed" onAction={showPost} onDismiss={() => setUndoHide(false)} /> : null;

  return (
    <div ref={cardRef} className={bare ? "relative w-full flex flex-col" : "relative w-full max-w-[560px] mx-auto bg-[var(--app-bg)] md:border md:border-gray-200 md:dark:border-gray-800 md:rounded-2xl md:mb-4 flex flex-col"}>
      {toast && (
        <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-10 left-1/2 -translate-x-1/2 toast-pill text-[var(--app-text)] px-5 min-h-[44px] flex items-center rounded-full z-[120] text-sm font-semibold anim-pop">
          {toast}
        </div>
      )}

      {hasMedia ? (
        <>
          <div className="flex items-center gap-3 px-4 pt-3 pb-2">
            <Avatar url={author.avatar_url} name={author.username} size={38} userId={post.user_id} username={author.username} />
            <div className="flex-1 min-w-0">{headerRow}</div>
            {menuButton}
          </div>
          {post.content && (
            <div className="px-4 pb-3 text-[17px] leading-snug font-medium text-gray-900 dark:text-gray-50">
              <p className={`whitespace-pre-wrap break-words ${captionOpen ? "" : "line-clamp-2"}`}><RichCaption text={post.content} /></p>
              {!captionOpen && ((post.content || "").length > 220 || ((post.content || "").match(/\n/g) || []).length > 3) && <button onClick={() => setCaptionOpen(true)} className="text-gray-500 font-semibold">more</button>}
            </div>
          )}

          <div data-media-post={post.id} className="relative select-none group mx-3 rounded-[22px] overflow-hidden">
            <div
              ref={scrollerRef}
              data-no-swipe
              style={{ aspectRatio: ratio }}
              className={`post-media flex w-full no-scrollbar overscroll-x-contain bg-black/5 dark:bg-black ${images.length > 1 ? "overflow-x-auto overflow-y-hidden snap-x snap-mandatory" : "overflow-hidden"}`}
              onScroll={(e) => {
                const el = e.currentTarget;
                setImgIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {images.map((src, i) => (
                <div key={i} className="relative w-full h-full shrink-0 snap-center snap-always overflow-hidden group/img">
                  {isVideoUrl(src) ? (
                    <PostVideo src={src} onOpen={() => handleMediaTap(i)} onMeta={(w, h) => i === 0 && fitRatio(w, h)} />
                  ) : (
                    <button type="button" onClick={() => handleMediaTap(i)} aria-label="View photo" className="absolute inset-0 w-full h-full">
                      <CachedImage src={src} alt="Post media" priority={i === 0} draggable={false} onLoad={(e) => i === 0 && fitRatio(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} className="absolute inset-0 w-full h-full object-cover" />
                    </button>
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
            {productLink}
            {actions}
            {repostLine}
          </div>
        </>
      ) : (
        // Text only posts: small picture beside the username only, text below
        <>
          <div className="flex items-center gap-3 px-4 pt-3 pb-1">
            {quote ? (
              <>
                <Avatar url={quote.reposterAvatar} name={quote.reposterName} size={38} userId={quote.reposterId} username={quote.reposterName} />
                <div className="flex-1 min-w-0 flex items-center gap-2">
                  <Link href={`/user/${quote.reposterName}`} className="font-extrabold text-[15px] text-gray-900 dark:text-white truncate">@{quote.reposterName}</Link>
                  {quote.at && <span className="text-sm font-medium text-gray-500 shrink-0">{timeAgo(quote.at)}</span>}
                </div>
              </>
            ) : (
              <>
                <Avatar url={author.avatar_url} name={author.username} size={38} userId={post.user_id} username={author.username} />
                <div className="flex-1 min-w-0">{headerRow}</div>
              </>
            )}
            {menuButton}
          </div>

          {quote ? (
            <div className="px-4 pt-1 pb-3">
              {quote.caption && <p className="text-[17px] leading-snug font-medium whitespace-pre-wrap break-words mb-3">{quote.caption}</p>}
              {/* The original post, embedded like a quote tweet */}
              <Link href={`/post/${post.id}`} className="block border border-gray-200 dark:border-gray-700 rounded-xl p-3 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                <div className="flex items-center gap-2 mb-1">
                  <Avatar url={author.avatar_url} name={author.username} size={22} />
                  <span className="text-sm font-bold truncate">@{author.username}</span>
                  <span className="text-xs text-gray-500 shrink-0">{timeAgo(post.created_at)}</span>
                </div>
                <p className="text-[15px] whitespace-pre-wrap break-words line-clamp-6"><RichCaption text={post.content} /></p>
              </Link>
            </div>
          ) : (
            post.content && (
              <div className="px-4 pt-1 pb-3 text-[17px] leading-snug font-medium text-gray-900 dark:text-gray-50">
                <p className={`whitespace-pre-wrap break-words ${captionOpen ? "" : "line-clamp-6"}`}><RichCaption text={post.content} /></p>
                {!captionOpen && ((post.content || "").length > 220 || ((post.content || "").match(/\n/g) || []).length > 3) && <button onClick={() => setCaptionOpen(true)} className="text-gray-500 font-semibold text-sm">Show more</button>}
              </div>
            )
          )}

          <div className="px-4 pb-3">
            {productLink}
            {actions}
            {repostLine}
          </div>
        </>
      )}

      {/* Likes, comments, reposts and share popup */}
      {panel && SIDE_PANELS.includes(panel) && (
        <>
          <div ref={panelBackdropRef} onClick={() => setPanel(null)} className="fixed inset-0 bg-black/50 z-[90] md:hidden anim-fade" />
          <div
            ref={panelRef}
            data-popover={post.id}
            style={{ ["--pl" as any]: `${panelPos.left}px`, ["--pt" as any]: `${panelPos.top}px` }}
            className={`fixed inset-x-0 bottom-0 ${panel === "likes" || panel === "reposts" ? "max-h-[56dvh] md:max-h-[400px] min-h-[170px]" : "h-[56dvh] md:h-[400px] md:max-h-[66vh]"} md:inset-x-auto md:bottom-auto md:left-[var(--pl)] md:top-[var(--pt)] md:w-[380px] z-[100] tray-surface rounded-t-2xl md:rounded-2xl md:border md:border-gray-200 md:dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col anim-sheet`}
          >
            <div data-sheet-handle className="md:hidden shrink-0 h-8 flex items-center justify-center touch-none text-gray-900 dark:text-white" aria-hidden><span className="w-11 h-1.5 rounded-full bg-current opacity-25" /></div>
            <div className="px-4 pb-3 md:py-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <h2 className="font-bold text-base text-center flex-1">{panelTitle}</h2>
              <button onClick={() => setPanel(null)} aria-label="Close" className="text-gray-500 hover:text-black dark:hover:text-white p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div data-sheet-scroll className="flex-1 overflow-y-auto overscroll-contain overflow-x-hidden p-4 no-scrollbar">
              {loadingPanel ? (
                <ListRowsSkeleton rows={6} />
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
                  <input value={shareQuery} onChange={(e) => setShareQuery(e.target.value)} placeholder="Search people" className="w-full bg-gray-100 dark:bg-[#0A084B] rounded-xl px-3 py-2 text-sm outline-none mb-2" />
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
                    {orderedLikers.some((u) => following.includes(u.id)) && <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Friends</p>}
                    {orderedLikers.filter((u) => following.includes(u.id)).map((u) => personRow(u))}
                    {orderedLikers.some((u) => following.includes(u.id)) && orderedLikers.some((u) => !following.includes(u.id)) && <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-3 mb-1">Others</p>}
                    {orderedLikers.filter((u) => !following.includes(u.id)).map((u) => personRow(u))}
                  </>
                )
              ) : panel === "reposts" ? (
                orderedReposts.length === 0 ? (
                  <div className="text-center text-gray-500 text-sm mt-10">None of your friends have reposted this.</div>
                ) : (
                  orderedReposts.map((r, idx) => {
                    const liked = r.likes.some((l: any) => l.user_id === me);
                    const isFriend = following.includes(r.user_id);
                    const prevFriend = idx > 0 && following.includes(orderedReposts[idx - 1].user_id);
                    const heading = null as string | null;
                    return (
                      <div key={r.id} className="py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
                        {heading && <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{heading}</p>}
                        <div className="flex gap-3">
                          <Avatar url={r.profiles?.avatar_url} name={r.profiles?.username} size={36} userId={r.profiles?.id} username={r.profiles?.username} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm">
                              <Link href={`/user/${r.profiles?.username}`} className="font-bold">{r.profiles?.username}</Link>
                              {following.includes(r.user_id) && <span className="ml-2 text-[10px] font-semibold text-blue-500">FRIEND</span>}
                              <span className="text-xs text-gray-500 ml-2">{timeAgo(r.created_at)}</span>
                            </p>
                            <LongPressArea onLongPress={() => { setRepostAnchor(null); setRepostMenu(r); }} className="min-w-0">
                            {r.caption ? <p className="text-sm mt-0.5 break-words">{r.caption}</p> : <p className="text-sm mt-0.5 text-gray-500">Reposted this</p>}
                            <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-500">
                              <button onClick={() => toggleRepostLike(r)} className="flex items-center gap-1 font-semibold">
                                {liked ? <HeartFilled cls="w-4 h-4 text-red-500" /> : <HeartOutline cls="w-4 h-4" />}
                                {r.likes.length > 0 && <span>{r.likes.length}</span>}
                              </button>
                              <button onClick={() => { setReplyRepostId(replyRepostId === r.id ? null : r.id); setRepostReplyText(""); }} className="font-semibold hover:text-gray-800 dark:hover:text-gray-200">Reply</button>
                              <button onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setRepostAnchor({ top: b.top, left: b.left, bottom: b.bottom, right: b.right }); setRepostMenu(r); }} aria-label="Repost actions" className="hidden md:flex ml-auto p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
                              </button>
                            </div>
                            </LongPressArea>
                            {r.replies.map((rep: any) => (
                              <LongPressArea key={rep.id} onLongPress={() => { setReplyAnchor(null); setReplyMenu({ reply: rep, repost: r }); }} className="flex gap-2 mt-2">
                                <Avatar url={rep.profiles?.avatar_url} name={rep.profiles?.username} size={24} userId={rep.profiles?.id} username={rep.profiles?.username} />
                                <p className="text-sm break-words min-w-0 flex-1"><span className="font-bold mr-1">{rep.profiles?.username}</span>{rep.content}</p>
                                <button onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setReplyAnchor({ top: b.top, left: b.left, bottom: b.bottom, right: b.right }); setReplyMenu({ reply: rep, repost: r }); }} aria-label="Reply actions" className="hidden md:flex shrink-0 p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
                                </button>
                              </LongPressArea>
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
              <>
                <div className="px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t border-gray-200 dark:border-gray-800 shrink-0">
                  {post.comments_off ? <p className="text-center text-sm text-gray-500 py-2.5">Comments are turned off for this post.</p> : (
                  <form onSubmit={(e) => { submitComment(e, null); setEmojiOpen(false); }} className="flex items-center gap-2.5">
                    <Avatar url={myProfile?.avatar_url} name={myProfile?.username || "Me"} size={34} />
                    <div className="flex-1 min-w-0 flex items-center h-11 rounded-full bg-gray-100 dark:bg-[#0A084B] border border-transparent focus-within:border-blue-500 pl-4 pr-1 transition-colors">
                      <input ref={commentInput} value={newComment} onChange={(e) => setNewComment(e.target.value)} onFocus={() => setEmojiOpen(false)} placeholder="Add a comment..." className="flex-1 min-w-0 bg-transparent text-[16px] focus:outline-none placeholder-gray-500 text-gray-900 dark:text-white" />
                      <button type="button" onClick={() => { setEmojiOpen((o) => !o); if (!emojiOpen) commentInput.current?.blur(); }} aria-label={emojiOpen ? "Hide emoji" : "Add emoji"} aria-pressed={emojiOpen} className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors ${emojiOpen ? "text-blue-500 bg-blue-500/10" : "text-gray-500 active:bg-gray-200 dark:active:bg-white/10"}`}>
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      </button>
                    </div>
                    <button type="submit" disabled={!newComment.trim()} className="h-11 px-4 rounded-full text-blue-500 font-semibold text-sm disabled:opacity-40 active:bg-blue-500/10">Post</button>
                  </form>
                  )}
                </div>
                {emojiOpen && <EmojiTray onClose={() => setEmojiOpen(false)} onPick={(e) => { recordEmoji(e); setNewComment((c) => c + e); }} />}
              </>
            )}
          </div>
        </>
      )}
      {/* Caption box: opens right after reposting, and again from press and hold, Edit caption */}
      {panel === "repostCaption" && (
        <>
          <div onClick={() => setPanel(null)} className="fixed inset-0 bg-black/50 z-[90] anim-fade" />
          <div data-popover={post.id} className="fixed z-[100] inset-x-3 top-[calc(env(safe-area-inset-top,0px)+4.5rem)] md:inset-x-auto md:left-[calc(50%-210px)] md:top-1/4 md:w-[420px] bg-white dark:bg-[#0A084B] rounded-2xl shadow-2xl p-4 anim-pop">
            <p className="font-bold text-base mb-1">{myCaption ? "Edit your caption" : "Add a caption"}</p>
            <p className="text-xs text-gray-500 mb-3">{myCaption ? "People see this with your repost." : "You reposted this. Say something about it, or skip."}</p>
            <textarea value={repostCaption} onChange={(e) => setRepostCaption(e.target.value)} rows={3} maxLength={280} placeholder="Say something about this post..." className="w-full bg-gray-100 dark:bg-[#0A084B] rounded-2xl p-3 text-[16px] outline-none resize-none" autoFocus />
            <div className="flex items-center justify-between mt-3">
              <span className="text-[11px] text-gray-400">{repostCaption.length}/280</span>
              <div className="flex gap-2">
                <button onClick={saveCaption} className="h-10 px-5 rounded-full text-sm font-semibold bg-blue-500 text-white active:bg-blue-600">Save</button>
              </div>
            </div>
          </div>
        </>
      )}
      {shareOpen && <ShareModal path={postPath} title="Share post" preview={{ image: images[0], subtitle: `@${author.username || "user"}`, title: post.content || undefined }} onClose={() => setShareOpen(false)} />}
      {viewer && <MediaViewer startPostId={post.id} startIndex={viewer.index} onClose={() => setViewer(null)} />}
      {repostMenu && !repostAnchor && (
        <ActionOverlay
          align="left"
          onClose={() => setRepostMenu(null)}
          preview={<div className="touch-nosel max-w-[88vw] rounded-2xl bg-white dark:bg-[#16146A] p-3"><p className="font-bold text-sm">{repostMenu.profiles?.username}</p><p className="text-sm break-words line-clamp-4">{repostMenu.caption || "Reposted this"}</p></div>}
          actions={repostActions(repostMenu).map((a) => ({ ...a, onClick: () => { setRepostMenu(null); a.onClick(); } }))}
        />
      )}
      {repostMenu && repostAnchor && (
        <FloatingMenu anchor={repostAnchor} actions={repostActions(repostMenu)} onClose={() => { setRepostMenu(null); setRepostAnchor(null); }} />
      )}
      {replyMenu && replyAnchor && (
        <FloatingMenu anchor={replyAnchor} actions={replyActions(replyMenu.reply, replyMenu.repost)} onClose={() => { setReplyMenu(null); setReplyAnchor(null); }} />
      )}
      {replyMenu && !replyAnchor && (
        <ActionOverlay
          align="left"
          onClose={() => setReplyMenu(null)}
          preview={<div className="touch-nosel max-w-[88vw] rounded-2xl bg-white dark:bg-[#16146A] p-3"><p className="font-bold text-sm">{replyMenu.reply.profiles?.username}</p><p className="text-sm break-words line-clamp-4">{replyMenu.reply.content}</p></div>}
          actions={replyActions(replyMenu.reply, replyMenu.repost).map((a) => ({ ...a, onClick: () => { setReplyMenu(null); a.onClick(); } }))}
        />
      )}
      {commentMenu && !commentMenu.anchor && (
        <ActionOverlay
          align="left"
          onClose={() => setCommentMenu(null)}
          preview={<div className="touch-nosel max-w-[88vw] rounded-2xl bg-white dark:bg-[#16146A] p-3"><p className="font-bold text-sm">{commentMenu.comment.profiles?.username}</p><p className="text-sm break-words line-clamp-4">{commentMenu.comment.content}</p></div>}
          actions={commentActions(commentMenu.comment).map((a) => ({ ...a, onClick: () => { setCommentMenu(null); a.onClick(); } }))}
        />
      )}
      {commentMenu && commentMenu.anchor && (
        <FloatingMenu anchor={commentMenu.anchor} actions={commentActions(commentMenu.comment)} onClose={() => setCommentMenu(null)} />
      )}
      {shareCommentId && <ShareModal path={`/post/${post.id}#comment-${shareCommentId}`} title="Share comment" onClose={() => setShareCommentId(null)} />}
    </div>
  );
}

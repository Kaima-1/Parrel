"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import ActionSheet, { SheetAction } from "@/components/ui/ActionSheet";
import ShareModal from "@/components/ui/ShareModal";
import CommentsSheet from "@/components/media/CommentsSheet";
import { SpeakerIcon } from "@/components/media/PostVideo";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { feedOrder, formatCount, FeedPost, getFeedPost, loadMoreVideoPosts, recordView } from "@/lib/mediaFeed";
import { isVideoUrl, notify, setFollow } from "@/lib/social";
import { applyMute, isMuted, setViewerOpen, useMuted } from "@/lib/videoPrefs";
import { haptics } from "@/lib/haptics";
import { confirmAsk, confirmUnfollow } from "@/lib/confirm";

interface Props { startPostId: string; startIndex: number; onClose: () => void }

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const SPEEDS = [1, 1.5, 2, 0.5];
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

interface Flags { liked: boolean; saved: boolean; reposted: boolean; likes: number; reposts: number; comments: number }

const initialFlags = (p: FeedPost, me: string | null): Flags => ({
  liked: !!p.raw?.likes?.some((l: any) => l.user_id === me),
  saved: !!p.raw?.saves?.some((s: any) => s.user_id === me),
  reposted: !!p.raw?.reposts?.some((r: any) => r.user_id === me),
  likes: p.likes,
  reposts: p.reposts,
  comments: p.comments,
});

const Ico = {
  heart: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  comment: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  repost: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  share: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
  save: "M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  link: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  open: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
  flag: "M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
};

/**
 * Full screen media viewer.
 * Photos: swipe sideways for the next photo, swipe up or down (or past the first and last photo) to close.
 * Videos: swipe sideways for the next media in the post, swipe up or down for the next or previous video. The list of videos
 * never runs out: it keeps loading older video posts, and starts over once it has shown them all.
 * Every post has working like, comment, repost, share and save buttons, a follow button and the post's action menu.
 */
export default function MediaViewer({ startPostId, startIndex, onClose }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const muted = useMuted();

  // ----- Which posts, in which order -----
  const [seq, setSeq] = useState<string[]>(() => {
    const order = feedOrder().filter((id) => getFeedPost(id)?.urls.some(isVideoUrl));
    const at = order.indexOf(startPostId);
    return at >= 0 ? order.slice(at) : [startPostId];
  });
  const [pos, setPos] = useState(0);
  const [index, setIndex] = useState(startIndex);
  const [slide, setSlide] = useState<0 | 1 | -1>(0);
  const postId = seq[pos];
  const post = getFeedPost(postId);
  const urls = post?.urls || [];
  const current = urls[index];
  const video = !!current && isVideoUrl(current);

  // ----- Who is looking -----
  const [me, setMe] = useState<string | null>(null);
  const [following, setFollowing] = useState<string[]>([]);
  const [flagsById, setFlagsById] = useState<Record<string, Flags>>({});
  const [capOpen, setCapOpen] = useState(false);
  const [panel, setPanel] = useState<null | "comments" | "menu" | "share">(null);
  const [toast, setToast] = useState("");
  const [popKey, setPopKey] = useState(0);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      setMe(user.id);
      const { data } = await supabase.from("follows").select("following_id").eq("follower_id", user.id);
      setFollowing((data || []).map((f: any) => f.following_id));
    })();
  }, [supabase]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2200); return () => clearTimeout(t); }, [toast]);

  // The page behind stays still, and its videos stay quiet
  useEffect(() => {
    setViewerOpen(true);
    const root = document.documentElement;
    root.classList.add("layer-open");
    return () => { setViewerOpen(false); root.classList.remove("layer-open"); };
  }, []);

  // Count a view once a post has been on screen for a moment
  useEffect(() => {
    if (!postId) return;
    const t = setTimeout(() => recordView(supabase, postId, me), 1000);
    return () => clearTimeout(t);
  }, [postId, me, supabase]);

  useEffect(() => { setCapOpen(false); }, [postId]);
  useEffect(() => { if (!post) onClose(); }, [post, onClose]);

  const flags: Flags = post ? flagsById[post.id] ?? initialFlags(post, me) : { liked: false, saved: false, reposted: false, likes: 0, reposts: 0, comments: 0 };
  const patch = (id: string, change: Partial<Flags>) => setFlagsById((all) => ({ ...all, [id]: { ...(all[id] ?? (getFeedPost(id) ? initialFlags(getFeedPost(id)!, me) : flags)), ...change } }));
  const needLogin = useCallback(() => { onClose(); router.push(loginUrl()); }, [onClose, router]);

  // ----- Endless videos -----
  const initialVideoIds = useRef<string[]>(seq);
  const cursor = useRef<string | null>(null);
  const exhausted = useRef(false);
  const loadingMore = useRef(false);
  const known = useRef(new Set(seq));
  useEffect(() => {
    const times = feedOrder().map((id) => getFeedPost(id)?.createdAt).filter(Boolean) as string[];
    times.sort();
    cursor.current = times[0] ?? null;
  }, []);

  const more = useCallback(async () => {
    if (loadingMore.current) return;
    loadingMore.current = true;
    try {
      if (!exhausted.current) {
        const res = await loadMoreVideoPosts(supabase, cursor.current, known.current);
        cursor.current = res.cursor;
        if (res.cursor === null) exhausted.current = true;
        if (res.ids.length) { res.ids.forEach((id) => known.current.add(id)); setSeq((s) => [...s, ...res.ids]); }
        else if (exhausted.current && initialVideoIds.current.length > 1) setSeq((s) => [...s, ...initialVideoIds.current]);
      } else if (initialVideoIds.current.length > 1) {
        // Everything has been shown once: begin again, so scrolling never stops
        setSeq((s) => [...s, ...initialVideoIds.current]);
      }
    } finally {
      loadingMore.current = false;
    }
  }, [supabase]);

  useEffect(() => { if (video && pos >= seq.length - 3) more(); }, [video, pos, seq.length, more]);

  const firstVideoIndex = (id: string) => Math.max(0, (getFeedPost(id)?.urls || []).findIndex(isVideoUrl));
  const goPost = useCallback((dir: 1 | -1) => {
    const next = pos + dir;
    if (next < 0) return onClose();
    if (next >= seq.length) { more(); return; }
    haptics.select();
    setSlide(dir);
    setPos(next);
    setIndex(firstVideoIndex(seq[next]));
  }, [pos, seq, more, onClose]);

  const goMedia = useCallback((dir: 1 | -1) => {
    const next = index + dir;
    if (next < 0 || next >= urls.length) return onClose();
    setIndex(next);
  }, [index, urls.length, onClose]);

  // ----- The video -----
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);
  const resume = useRef(false);
  const [playing, setPlaying] = useState(true);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState(false);
  const [rate, setRate] = useState(1);
  const [chrome, setChrome] = useState(true);

  useEffect(() => { if (videoRef.current) videoRef.current.muted = muted; }, [muted, current]);
  useEffect(() => { if (videoRef.current) videoRef.current.playbackRate = rate; }, [rate, current]);

  // The timeline is drawn straight into the page every frame, so it moves smoothly without redrawing the whole viewer
  useEffect(() => {
    if (!video) return;
    let raf = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && !dragging.current && v.duration) {
        const pct = (v.currentTime / v.duration) * 100;
        if (fillRef.current) fillRef.current.style.width = `${pct}%`;
        if (thumbRef.current) thumbRef.current.style.left = `${pct}%`;
        if (nowRef.current) nowRef.current.textContent = fmtTime(v.currentTime);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [video, current, postId]);

  const startPlayback = (v: HTMLVideoElement) => {
    v.muted = isMuted();
    v.playbackRate = rate;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    haptics.tap();
    if (v.paused) { v.play().catch(() => {}); } else { v.pause(); }
  };

  const toggleMute = () => { haptics.tap(); applyMute(videoRef.current, !muted); };

  const seekTo = (clientX: number) => {
    const v = videoRef.current;
    const track = trackRef.current;
    if (!v || !track || !v.duration) return;
    const r = track.getBoundingClientRect();
    const ratio = clamp((clientX - r.left) / r.width, 0, 1);
    const t = ratio * v.duration;
    if ("fastSeek" in v && typeof (v as any).fastSeek === "function") (v as any).fastSeek(t); else v.currentTime = t;
    if (fillRef.current) fillRef.current.style.width = `${ratio * 100}%`;
    if (thumbRef.current) thumbRef.current.style.left = `${ratio * 100}%`;
    if (nowRef.current) nowRef.current.textContent = fmtTime(t);
  };
  const seekDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const v = videoRef.current;
    dragging.current = true;
    resume.current = !!v && !v.paused;
    if (v) v.pause();
    setSeeking(true);
    haptics.tap();
    seekTo(e.clientX);
  };
  const seekMove = (e: React.PointerEvent) => { if (dragging.current) seekTo(e.clientX); };
  const seekUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setSeeking(false);
    const v = videoRef.current;
    if (v && resume.current) v.play().catch(() => {});
  };

  // ----- Gestures on the stage -----
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const wheelAt = useRef(0);

  const down = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    axis.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!axis.current && Math.max(Math.abs(dx), Math.abs(dy)) > 8) axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (axis.current === "x") setDrag({ x: dx, y: 0 });
    else if (axis.current === "y") setDrag({ x: 0, y: dy });
  };
  const up = () => {
    const a = axis.current;
    const { x, y } = drag;
    start.current = null;
    axis.current = null;
    setDrag({ x: 0, y: 0 });
    if (!a) { if (video) togglePlay(); else setChrome((c) => !c); return; }
    if (a === "x" && Math.abs(x) > 70) goMedia(x < 0 ? 1 : -1);
    else if (a === "y" && Math.abs(y) > 90) { if (video && !(pos === 0 && y > 0)) goPost(y < 0 ? 1 : -1); else onClose(); }
  };
  const wheel = (e: React.WheelEvent) => {
    if (!video || Math.abs(e.deltaY) < 24) return;
    const now = Date.now();
    if (now - wheelAt.current < 700) return;
    wheelAt.current = now;
    if (e.deltaY < 0 && pos === 0) return;
    goPost(e.deltaY > 0 ? 1 : -1);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === "INPUT" || t?.tagName === "TEXTAREA") return;
      if (panel) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goMedia(1);
      else if (e.key === "ArrowLeft") goMedia(-1);
      else if (video && e.key === "ArrowDown") goPost(1);
      else if (video && e.key === "ArrowUp" && pos > 0) goPost(-1);
      else if (video && e.key === " ") { e.preventDefault(); togglePlay(); }
      else if (video && (e.key === "m" || e.key === "M")) toggleMute();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goMedia, goPost, video, onClose, panel, pos, muted]);

  // ----- Engagement -----
  const busy = useRef(false);
  const like = async () => {
    if (!post) return;
    if (!me) return needLogin();
    if (busy.current) return;
    busy.current = true;
    const was = flags.liked;
    haptics.like();
    if (!was) setPopKey((k) => k + 1);
    patch(post.id, { liked: !was, likes: flags.likes + (was ? -1 : 1) });
    try {
      if (was) { const { error } = await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", me); if (error) throw error; }
      else { const { error } = await supabase.from("likes").insert({ post_id: post.id, user_id: me }); if (error) throw error; await notify(supabase, post.userId || "", me, "like", post.id); }
    } catch (err) {
      console.error(err);
      patch(post.id, { liked: was, likes: flags.likes });
      setToast("Could not update like.");
    } finally { busy.current = false; }
  };

  const save = async () => {
    if (!post) return;
    if (!me) return needLogin();
    const was = flags.saved;
    haptics.select();
    patch(post.id, { saved: !was });
    try {
      const { error } = was ? await supabase.from("saves").delete().eq("post_id", post.id).eq("user_id", me) : await supabase.from("saves").insert({ post_id: post.id, user_id: me });
      if (error) throw error;
      setToast(was ? "Removed from saved" : "Post saved");
    } catch (err) { console.error(err); patch(post.id, { saved: was }); setToast("Could not save post."); }
  };

  const repost = async () => {
    if (!post) return;
    if (!me) return needLogin();
    const was = flags.reposted;
    haptics.select();
    patch(post.id, { reposted: !was, reposts: Math.max(0, flags.reposts + (was ? -1 : 1)) });
    try {
      if (was) { const { error } = await supabase.from("reposts").delete().eq("post_id", post.id).eq("user_id", me); if (error) throw error; setToast("Repost removed"); }
      else { const { error } = await supabase.from("reposts").insert({ post_id: post.id, user_id: me, caption: null }); if (error) throw error; await notify(supabase, post.userId || "", me, "repost", post.id); setToast("Reposted"); }
    } catch (err) { console.error(err); patch(post.id, { reposted: was, reposts: flags.reposts }); setToast("Could not repost."); }
  };

  const isOwn = !!post && me === post.userId;
  const followed = !!post?.userId && following.includes(post.userId);
  const toggleFollow = async () => {
    if (!post?.userId || isOwn) return;
    if (!me) return needLogin();
    const was = following.includes(post.userId);
    // Unfollowing always asks first
    if (was && !(await confirmUnfollow(post.author.username))) return;
    haptics.select();
    const target = post.userId;
    setFollowing((f) => (was ? f.filter((id) => id !== target) : [...f, target]));
    try { await setFollow(supabase, me, target, !was); }
    catch (err) { console.error(err); setFollowing((f) => (was ? [...f, target] : f.filter((id) => id !== target))); setToast("Could not update follow."); }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`); setToast("Link copied"); } catch { setToast("Could not copy link."); }
  };
  const report = async () => {
    if (!me) return needLogin();
    const { error } = await supabase.from("post_reports").insert({ post_id: postId, reporter_id: me, reason: "reported" });
    setToast(error && error.code !== "23505" ? "Could not report post." : "Thanks, we will review this post.");
  };
  const remove = async () => {
    if (!me || !isOwn) return;
    if (!(await confirmAsk({ title: "Delete this post?", body: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("posts").delete().eq("id", postId).eq("user_id", me);
    if (error) return setToast("Could not delete post.");
    onClose();
    window.dispatchEvent(new Event("parrel:post-created"));
    window.location.reload();
  };

  const menuActions: SheetAction[] = [
    { label: "Copy link", icon: Ico.link, onClick: copyLink },
    { label: "Share", icon: Ico.share, onClick: () => setPanel("share") },
    { label: flags.saved ? "Remove from saved" : "Save post", icon: Ico.save, onClick: save },
    { label: "Open full post", icon: Ico.open, onClick: () => { onClose(); router.push(`/post/${postId}`); } },
    { label: "View profile", icon: Ico.user, onClick: () => { onClose(); router.push(`/user/${post?.author.username}`); } },
    isOwn ? { label: "Delete post", icon: Ico.trash, danger: true, onClick: remove } : { label: "Report", icon: Ico.flag, danger: true, onClick: report },
  ];

  if (!post || !current) return null;

  const dragFade = Math.max(0.35, 1 - Math.abs(drag.y) / 420);
  const showChrome = chrome || video;
  const count = "text-[14px] font-bold tabular-nums leading-none";
  const btn = "flex items-center gap-1.5 press h-11 min-w-[40px]";
  const canUp = video && pos > 0;
  const iconStroke = (on?: boolean, color = "") => ({ className: `w-[26px] h-[26px] ${color}`, fill: on ? "currentColor" : "none", stroke: "currentColor", viewBox: "0 0 24 24", strokeWidth: 2 });

  return createPortal(
    <div className="fixed inset-0 z-[300] text-white select-none anim-fade" style={{ opacity: dragFade, background: "#010023" }} onWheel={wheel}>
      {/* Stage */}
      <div className="absolute inset-0 overflow-hidden" style={{ touchAction: "none" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div key={`${pos}-${postId}`} className={`absolute inset-0 ${slide === 1 ? "anim-vslide-up" : slide === -1 ? "anim-vslide-down" : ""}`}>
          <div className="absolute inset-0 flex" style={{ transform: `translate3d(calc(${-index * 100}% + ${drag.x}px), ${drag.y}px, 0)`, transition: start.current ? "none" : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}>
            {urls.map((src, i) => (
              <div key={`${postId}-${i}`} className="relative w-full h-full shrink-0 flex items-center justify-center">
                {isVideoUrl(src) ? (
                  i === index ? (
                    <video
                      key={`${pos}-${src}`}
                      ref={(v) => { videoRef.current = v; if (v) v.muted = isMuted(); }}
                      src={src}
                      autoPlay
                      loop
                      playsInline
                      onLoadedData={(e) => startPlayback(e.currentTarget)}
                      onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                      onPlay={() => setPlaying(true)}
                      onPause={() => { if (!dragging.current) setPlaying(false); }}
                      className="max-w-full max-h-full w-full h-full object-contain"
                    />
                  ) : <video src={src} muted playsInline preload="metadata" className="max-w-full max-h-full w-full h-full object-contain" />
                ) : (
                  <img src={src} alt="" draggable={false} className="max-w-full max-h-full w-full h-full object-contain" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Paused marker */}
      {video && !playing && !seeking && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-[76px] h-[76px] rounded-full glass flex items-center justify-center anim-pop" style={{ background: "rgba(1,0,35,.45)" }}>
            <svg className="w-9 h-9 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </div>
        </div>
      )}

      {/* Top: close, position, mute */}
      <div className={`absolute top-0 inset-x-0 px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-6 flex items-center justify-between transition-opacity duration-200 ${showChrome ? "opacity-100" : "opacity-0 pointer-events-none"}`} style={{ background: "linear-gradient(to bottom, rgba(1,0,35,.65), transparent)" }}>
        <button onClick={() => { haptics.tap(); onClose(); }} aria-label="Close" className="w-11 h-11 rounded-full glass border border-white/15 flex items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        {urls.length > 1 ? (
          <div className="flex items-center gap-1.5 px-3 h-8 rounded-full glass border border-white/10" style={{ background: "rgba(255,255,255,.12)" }}>
            {urls.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/45"}`} />)}
          </div>
        ) : <span />}
        {video ? (
          <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="w-11 h-11 rounded-full glass border border-white/15 flex items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}><SpeakerIcon muted={muted} className="w-5 h-5" /></button>
        ) : <span className="w-11" />}
      </div>

      {/* Desktop arrows between the pictures of a post */}
      {index > 0 && <button onClick={() => goMedia(-1)} aria-label="Previous" className="hidden md:flex absolute left-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full glass border border-white/15 items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M15 19l-7-7 7-7" /></svg></button>}
      {index < urls.length - 1 && <button onClick={() => goMedia(1)} aria-label="Next" className="hidden md:flex absolute right-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full glass border border-white/15 items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M9 5l7 7-7 7" /></svg></button>}

      {/* Desktop: up and down between videos. There is no up button on the video you came in on. */}
      {video && (
        <div className="hidden md:flex absolute right-5 bottom-[240px] flex-col gap-2">
          {canUp && <button onClick={() => goPost(-1)} aria-label="Previous video" className="w-11 h-11 rounded-full glass border border-white/15 flex items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 15l7-7 7 7" /></svg></button>}
          <button onClick={() => goPost(1)} aria-label="Next video" className="w-11 h-11 rounded-full glass border border-white/15 flex items-center justify-center press" style={{ background: "rgba(255,255,255,.12)" }}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M19 9l-7 7-7-7" /></svg></button>
        </div>
      )}

      {/* Bottom: the post. Author and follow, caption, engagement buttons, the view count under them, and the video controls. */}
      <div className={`absolute bottom-0 inset-x-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 transition-opacity duration-200 ${showChrome ? "opacity-100" : "opacity-0 pointer-events-none"}`} style={{ background: "linear-gradient(to top, rgba(1,0,35,.78), transparent)" }}>
        <div className="mx-auto max-w-[640px] rounded-[26px] border border-white/10 glass p-3.5" style={{ background: "rgba(1,0,35,.58)" }}>
          <div className="flex items-center gap-2.5">
            <Link href={`/user/${post.author.username}`} onClick={onClose} className="shrink-0"><Avatar url={post.author.avatar_url} name={post.author.username} size={38} ring={false} /></Link>
            <Link href={`/user/${post.author.username}`} onClick={onClose} className="min-w-0 flex-1 font-extrabold text-[15px] truncate">@{post.author.username || "user"}</Link>
            {!isOwn && post.userId && (
              <button onClick={toggleFollow} className={`shrink-0 h-9 px-4 rounded-full text-[13px] font-bold press transition-colors ${followed ? "bg-white/15 text-white border border-white/20" : "bg-white text-black"}`}>{followed ? "Following" : "Follow"}</button>
            )}
            <button onClick={() => { haptics.tap(); setPanel("menu"); }} aria-label="Post actions" className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center press bg-white/10">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d={Ico.more} /></svg>
            </button>
          </div>

          {post.content && (
            <button onClick={() => setCapOpen((o) => !o)} className="mt-2.5 block w-full text-left">
              <p className={`text-[14px] leading-snug text-white/85 break-words whitespace-pre-wrap ${capOpen ? "" : "line-clamp-2"}`}>{post.content}</p>
            </button>
          )}

          {/* Buttons sit together on the left, counts only appear when there is something to count, bookmark on the right */}
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={like} aria-label={flags.liked ? "Unlike" : "Like"} aria-pressed={flags.liked} className={btn}>
                <span key={popKey} className={`relative inline-flex ${flags.liked && popKey ? "anim-heart" : ""}`}>
                  {flags.liked && popKey > 0 && <span className="heart-ring absolute inset-0 rounded-full bg-red-500/40" />}
                  <svg {...iconStroke(flags.liked, flags.liked ? "text-red-500" : "")}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.heart} /></svg>
                </span>
                {flags.likes > 0 && <span className={count}>{formatCount(flags.likes)}</span>}
              </button>
              <button onClick={() => { haptics.tap(); setPanel("comments"); }} aria-label="Comments" className={btn}>
                <svg {...iconStroke()}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.comment} /></svg>
                {flags.comments > 0 && <span className={count}>{formatCount(flags.comments)}</span>}
              </button>
              <button onClick={repost} aria-label={flags.reposted ? "Undo repost" : "Repost"} aria-pressed={flags.reposted} className={btn}>
                <svg {...iconStroke(false, flags.reposted ? "text-green-400" : "")}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.repost} /></svg>
                {flags.reposts > 0 && <span className={count}>{formatCount(flags.reposts)}</span>}
              </button>
              <button onClick={() => { haptics.tap(); setPanel("share"); }} aria-label="Share" className={btn}>
                <svg {...iconStroke()}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.share} /></svg>
              </button>
            </div>
            <button onClick={save} aria-label={flags.saved ? "Remove from saved" : "Save"} aria-pressed={flags.saved} className={btn}>
              <svg {...iconStroke(flags.saved)}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.save} /></svg>
            </button>
          </div>
          <p className="text-[12px] font-medium text-white/50 -mt-0.5 mb-0.5">{formatCount(post.views)} {post.views === 1 ? "view" : "views"}</p>

          {video && (
            <div className="mt-2 flex items-center gap-3">
              <button onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} className="w-10 h-10 rounded-full bg-white/12 flex items-center justify-center press shrink-0" style={{ background: "rgba(255,255,255,.12)" }}>
                {playing ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg> : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
              </button>
              <span ref={nowRef} className="text-[12px] tabular-nums w-9 text-white/80">0:00</span>
              <div
                ref={trackRef}
                data-drag={seeking ? 1 : 0}
                role="slider"
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                tabIndex={0}
                onPointerDown={seekDown}
                onPointerMove={seekMove}
                onPointerUp={seekUp}
                onPointerCancel={seekUp}
                onKeyDown={(e) => { const v = videoRef.current; if (!v) return; if (e.key === "ArrowRight") v.currentTime += 5; if (e.key === "ArrowLeft") v.currentTime -= 5; }}
                className="seek-track relative flex-1 h-9 flex items-center cursor-pointer"
              >
                <div className="w-full h-[5px] rounded-full bg-white/25 overflow-hidden"><div ref={fillRef} className="h-full rounded-full bg-white" style={{ width: "0%" }} /></div>
                <span ref={thumbRef} className="seek-thumb absolute top-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-lg -translate-x-1/2 -translate-y-1/2" style={{ left: "0%" }} />
              </div>
              <span className="text-[12px] tabular-nums w-9 text-right text-white/80">{fmtTime(duration)}</span>
              <button onClick={() => { haptics.tap(); setRate((r) => SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length]); }} aria-label="Playback speed" className="h-8 min-w-[44px] px-2 rounded-full text-[12px] font-bold press shrink-0" style={{ background: "rgba(255,255,255,.12)" }}>{rate}x</button>
            </div>
          )}
        </div>
      </div>

      {toast && <div className="absolute left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+14rem)] px-4 py-2 rounded-full bg-white text-black text-sm font-semibold anim-pop shadow-xl z-[5]">{toast}</div>}

      {panel === "comments" && <CommentsSheet postId={post.id} ownerId={post.userId} me={me} onClose={() => setPanel(null)} onCount={(n) => patch(post.id, { comments: n })} onNeedLogin={needLogin} />}
      {panel === "menu" && <ActionSheet title={`@${post.author.username || "user"}'s post`} actions={menuActions} onClose={() => setPanel(null)} />}
      {panel === "share" && <ShareModal z={450} path={`/post/${post.id}`} title="Share post" preview={{ image: urls[0], subtitle: `@${post.author.username || "user"}`, title: post.content || undefined }} onClose={() => setPanel(null)} />}
    </div>,
    document.body
  );
}

"use client";

import RichCaption from "@/components/ui/RichCaption";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import ActionSheet from "@/components/ui/ActionSheet";
import type { MenuAction } from "@/types/ui";
import ShareModal from "@/components/ui/ShareModal";
import CommentsSheet from "@/components/media/CommentsSheet";
import { SpeakerIcon } from "@/components/media/PostVideo";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { feedOrder, formatCount, FeedPost, getFeedPost, loadMoreVideoPosts, recordView } from "@/lib/mediaFeed";
import { getFollowingIds, isVideoUrl, notify, peekFollowing, setFollow } from "@/lib/social";
import { applyMute, setViewerOpen, useMuted } from "@/lib/videoPrefs";
import SeekBar from "@/components/media/SeekBar";
import PlaybackSheet from "@/components/media/PlaybackSheet";
import FollowPill from "@/components/ui/FollowPill";
import CachedImage from "@/components/ui/CachedImage";
import { useIsDark } from "@/hooks/useIsDark";
import { keepMedia, useLocalSrc, warmMedia } from "@/lib/mediaCache";
import { haptics } from "@/lib/haptics";
import { confirmAsk, confirmUnfollow } from "@/lib/confirm";
import { forgetPost } from "@/lib/cache";
import { useHistoryLayer } from "@/hooks/useHistoryLayer";


interface Props { startPostId: string; startIndex: number; onClose: () => void }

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
  share: "M20.5 3.5Q22 3 21.3 4.5L13 20q-.7 1.4-1.3-.3l-2.3-5.8-5.8-2.3q-1.7-.6-.1-1.3L20.5 3.5zM9.4 13.9 15 8.5",
  save: "M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14.5q0 1.7-1.5.9l-4.7-2.5q-.8-.4-1.6 0l-4.7 2.5Q5 21.2 5 19.5V5z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  link: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  open: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
  flag: "M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9",
  playback: "M5 7.97A2.8 2.8 0 0 1 9.02 5.45L17.32 9.48A2.8 2.8 0 0 1 17.32 14.52L9.02 18.55A2.8 2.8 0 0 1 5 16.03z",
  check: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  cross: "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z",
  next: "M13 5l7 7-7 7M5 5l7 7-7 7",
  edit: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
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
  useEffect(() => { applyMute(null, false); }, []);
  // The preview is its own page: it takes a history step, so the back button or swipe back returns to where you were
  useHistoryLayer(true, onClose, true);

  // ----- Which posts, in which order -----
  const [seq, setSeq] = useState<string[]>(() => {
    const order = feedOrder().filter((id) => getFeedPost(id)?.urls.some(isVideoUrl));
    const at = order.indexOf(startPostId);
    return at >= 0 ? order.slice(at) : [startPostId];
  });
  const [pos, setPos] = useState(0);
  const [index, setIndex] = useState(startIndex);
  const postId = seq[pos];
  const post = getFeedPost(postId);
  const urls = post?.urls || [];
  const current = urls[index];
  const video = !!current && isVideoUrl(current);

  // ----- Who is looking -----
  const cachedFollows = useMemo(() => peekFollowing(), []);
  const [me, setMe] = useState<string | null>(cachedFollows?.me ?? null);
  // The follow button only appears once we know who is looking and who they follow, so it never flips from Follow to Following.
  // When the page behind already knows, the answer is there from the very first frame.
  const [ready, setReady] = useState(!!cachedFollows);
  const [following, setFollowing] = useState<string[]>(cachedFollows?.ids ?? []);
  const [autoScroll, setAutoScroll] = useState(false);
  const [cleanView, setCleanView] = useState(false);
  const [flagsById, setFlagsById] = useState<Record<string, Flags>>({});
  const [capOpen, setCapOpen] = useState(false);
  const [seeking, setSeeking] = useState(false);
  const [panel, setPanel] = useState<null | "comments" | "menu" | "share" | "playback">(null);
  const [toast, setToast] = useState("");
  const [popKey, setPopKey] = useState(0);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { setReady(true); return; }
      setMe(user.id);
      const ids = await getFollowingIds(supabase, user.id);
      setFollowing(ids);
      setReady(true);
    })();
  }, [supabase]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2400); return () => clearTimeout(t); }, [toast]);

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
  const needLogin = useCallback(() => { router.push(loginUrl()); }, [router]);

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
    const feedVideos = feedOrder().filter((id) => (getFeedPost(id)?.urls || []).some(isVideoUrl));
    pool.current = [...feedVideos, ...seq.filter((id) => !feedVideos.includes(id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every video this viewer knows about, in the order they appear on the page, so that after the last one scrolling carries on from the top
  const pool = useRef<string[]>([]);
  const inflight = useRef<Promise<number> | null>(null);
  const more = useCallback((): Promise<number> => {
    // A second request while one is running waits for that one, so a swipe at the end is never lost
    if (inflight.current) return inflight.current;
    const run = async (): Promise<number> => {
      let added = 0;
      try {
        if (!exhausted.current) {
          const res = await loadMoreVideoPosts(supabase, cursor.current, known.current);
          cursor.current = res.cursor;
          if (res.cursor === null) exhausted.current = true;
          if (res.ids.length) {
            res.ids.forEach((id) => known.current.add(id));
            pool.current = [...pool.current, ...res.ids.filter((id) => !pool.current.includes(id))];
            added = res.ids.length;
            setSeq((s) => [...s, ...res.ids]);
          }
        }
        if (added === 0 && exhausted.current && pool.current.length > 1) {
          // Everything has been shown once: begin again from the first video, so scrolling never stops
          added = pool.current.length;
          const again = pool.current;
          setSeq((s) => [...s, ...again]);
        }
      } finally {
        inflight.current = null;
      }
      return added;
    };
    inflight.current = run();
    return inflight.current;
  }, [supabase]);

  useEffect(() => { if (video && pos >= seq.length - 4) more(); }, [video, pos, seq.length, more]);

  const firstVideoIndex = (id: string) => Math.max(0, (getFeedPost(id)?.urls || []).findIndex(isVideoUrl));
  const goMedia = useCallback((dir: 1 | -1) => {
    const next = index + dir;
    if (next < 0 || next >= urls.length) return onClose();
    setIndex(next);
  }, [index, urls.length, onClose]);

  // ----- The video -----
  const [vEl, setVEl] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [rate, setRate] = useState(1);
  // Press and hold on the sides of a video plays it at 2x; sliding down while holding locks that speed
  const [boost, setBoost] = useState<null | "hold" | "locked">(null);
  const boostRef = useRef<null | "hold" | "locked">(null);
  useLayoutEffect(() => { boostRef.current = boost; });
  const effRate = boost ? 2 : rate;
  useEffect(() => { setBoost(null); }, [postId]);
  const [panelOpen, setPanelOpen] = useState(true);
  // Where the picture really starts. The close and menu buttons sit inside it, not half way over its edge.
  const [frameTop, setFrameTop] = useState(0);
  const [panelH, setPanelH] = useState(230);
  const panelRef = useRef<HTMLDivElement>(null);
  const dark = useIsDark();

  useEffect(() => { setPlaying(true); }, [postId, index]);
  useEffect(() => { if (vEl) vEl.playbackRate = effRate; }, [effRate, vEl]);
  useEffect(() => { if (vEl) vEl.muted = muted; }, [muted, vEl]);
  // The panel's real height, so the picture is always laid out in the space above it and never hides behind it
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight));
    ro.observe(el);
    setPanelH(el.offsetHeight);
    return () => ro.disconnect();
  }, [video, !!post]);

  // The next and previous videos are fetched ahead, so a swipe lands on a video that is ready
  // (only after the current video is running, so the next ones never compete with it for the connection)
  useEffect(() => {
    if (!vEl) return;
    let t: any;
    const go = () => {
      t = setTimeout(() => {
        const ahead = [seq[pos + 1]].map((id) => (id ? getFeedPost(id)?.urls : undefined)).flat();
        warmMedia(ahead as string[], isVideoUrl);
      }, 1500);
    };
    if (vEl.readyState >= 4) go(); else vEl.addEventListener("canplaythrough", go, { once: true });
    return () => { clearTimeout(t); vEl.removeEventListener("canplaythrough", go); };
  }, [pos, seq, vEl]);

  const togglePlay = () => {
    if (!vEl) return;
    haptics.tap();
    if (vEl.paused) vEl.play().catch(() => {}); else vEl.pause();
  };
  const toggleMute = () => { haptics.tap(); applyMute(vEl, !muted); };
  useEffect(() => {
    const calc = () => {
      if (!vEl || !vEl.videoWidth) { setFrameTop(0); return; }
      const H = window.innerHeight, W = window.innerWidth;
      const h = Math.min(H, (W * vEl.videoHeight) / vEl.videoWidth);
      setFrameTop(Math.max(0, (H - h) / 2));
    };
    calc();
    vEl?.addEventListener("loadedmetadata", calc);
    window.addEventListener("resize", calc);
    return () => { vEl?.removeEventListener("loadedmetadata", calc); window.removeEventListener("resize", calc); };
  }, [vEl]);

  // ----- Gestures on the stage: a vertical swipe pages between videos and the layers follow the finger -----
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [settle, setSettle] = useState<0 | 1 | -1>(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const wheelAt = useRef(0);
  // Two fingers: spreading them apart (zoom in) clears the display, pinching back brings the buttons back
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const pinchOn = useRef(false);
  const pinchDone = useRef(false);
  const pinchStart = useRef(0);
  const sideHold = useRef(false);
  const pinchDist = () => { const [a, b] = Array.from(ptrs.current.values()); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const enterClear = () => { haptics.select(); setCleanView(true); setPanelOpen(false); setCapOpen(false); };
  const exitClear = () => { haptics.tap(); setCleanView(false); setPanelOpen(true); };

  const goPost = useCallback((dir: 1 | -1) => {
    if (settle) return;
    const next = pos + dir;
    if (next < 0) return onClose();
    if (next >= seq.length) {
      // At the end of what is loaded: fetch more, snap back, and carry on if something arrived
      setDrag({ x: 0, y: 0 });
      more().then((n) => {
        if (n > 0) setTimeout(() => goPostRef.current?.(dir), 60);
        else if (vEl) { vEl.currentTime = 0; vEl.play().catch(() => {}); } // the only video there is: play it again
      });
      return;
    }
    haptics.select();
    // Moving to another video always brings the buttons back
    if (cleanView) { setCleanView(false); setPanelOpen(true); }
    setDrag({ x: 0, y: 0 });
    setSettle(dir);
    window.setTimeout(() => { setSettle(0); setPos(next); setIndex(firstVideoIndex(seq[next])); }, 330);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, seq, more, onClose, settle, vEl, cleanView]);

  const goPostRef = useRef<((d: 1 | -1) => void) | null>(null);
  goPostRef.current = goPost;

  // Holding a finger on a video pauses it and opens the playback popup (like Instagram reels). Letting go without a menu resumes.
  const holdTimer = useRef<any>(null);
  const held = useRef(false);
  const resumeAfter = useRef(false);
  const inside = (e: React.SyntheticEvent) => (e.currentTarget as HTMLElement).contains(e.target as Node);
  const down = (e: React.PointerEvent) => {
    if (settle || panel || !inside(e)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size >= 2) {
      pinchOn.current = true; pinchDone.current = false; pinchStart.current = pinchDist() || 1;
      start.current = null; axis.current = null; held.current = false; clearTimeout(holdTimer.current);
      setDrag({ x: 0, y: 0 });
      return;
    }
    start.current = { x: e.clientX, y: e.clientY };
    axis.current = null;
    held.current = false;
    clearTimeout(holdTimer.current);
    if (video && !(e.target as HTMLElement).closest?.("[data-no-tap]")) {
      // The sides of the screen speed the video up, the middle opens the options
      const side = e.clientX < window.innerWidth * 0.3 || e.clientX > window.innerWidth * 0.7;
      holdTimer.current = setTimeout(() => {
        if (axis.current || !start.current) return;
        held.current = true;
        haptics.longPress();
        if (side) { sideHold.current = true; setBoost("hold"); return; }
        resumeAfter.current = !!vEl && !vEl.paused;
        vEl?.pause();
        setPanel("playback");
      }, side ? 320 : 420);
    }
  };
  const move = (e: React.PointerEvent) => {
    if (ptrs.current.has(e.pointerId)) ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchOn.current) {
      if (ptrs.current.size >= 2 && !pinchDone.current) {
        const ratio = pinchDist() / pinchStart.current;
        if (ratio > 1.3 && !cleanView) { pinchDone.current = true; enterClear(); }
        else if (ratio < 0.75 && cleanView) { pinchDone.current = true; exitClear(); }
      }
      return;
    }
    if (sideHold.current) {
      if (start.current && boostRef.current === "hold" && e.clientY - start.current.y > 70) { setBoost("locked"); haptics.success(); }
      return;
    }
    if (!start.current || !inside(e)) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!axis.current && Math.max(Math.abs(dx), Math.abs(dy)) > 8) { axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; clearTimeout(holdTimer.current); try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* the finger already left */ } }
    if (axis.current === "x") setDrag({ x: urls.length > 1 ? dx : dx * 0.25, y: 0 });
    else if (axis.current === "y") setDrag({ x: 0, y: video && !(pos === 0 && dy > 0) ? dy : dy * 0.5 });
  };
  const up = (e: React.PointerEvent) => {
    const multi = ptrs.current.size >= 2;
    ptrs.current.delete(e.pointerId);
    if (multi || pinchOn.current) {
      if (ptrs.current.size === 0) { pinchOn.current = false; pinchDone.current = false; }
      start.current = null; axis.current = null; clearTimeout(holdTimer.current); setDrag({ x: 0, y: 0 });
      return;
    }
    // A tap inside a tray (comments, share, playback, menus) is drawn outside this layer. It must never reach the video.
    if (!inside(e)) return;
    if (sideHold.current) {
      // Letting go ends the fast speed, unless it was locked by sliding down
      sideHold.current = false; held.current = false; start.current = null; axis.current = null; clearTimeout(holdTimer.current);
      if (boostRef.current === "hold") setBoost(null);
      return;
    }
    const a = axis.current;
    const { x, y } = drag;
    start.current = null;
    axis.current = null;
    clearTimeout(holdTimer.current);
    if (!a) {
      setDrag({ x: 0, y: 0 });
      if (held.current) { held.current = false; return; }
      if (panel) return;
      if (!(e.target as HTMLElement).closest?.("[data-no-tap]")) {
        // A tap on a video pauses or plays it. On a photo it clears the display (the whole picture, no buttons), and the next tap brings them back.
        if (video) togglePlay(); else if (cleanView) exitClear(); else enterClear();
      }
      return;
    }
    if (a === "x") { setDrag({ x: 0, y: 0 }); if (Math.abs(x) > 70) goMedia(x < 0 ? 1 : -1); return; }
    if (Math.abs(y) > 90) {
      if (video && !(pos === 0 && y > 0)) { goPost(y < 0 ? 1 : -1); return; }
      onClose();
      return;
    }
    setDrag({ x: 0, y: 0 });
  };
  const wheel = (e: React.WheelEvent) => {
    if (panel || !inside(e) || !video || Math.abs(e.deltaY) < 24) return;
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
  }, [goMedia, goPost, video, onClose, panel, pos, muted, vEl]);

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
    forgetPost(postId);
    onClose();
    window.dispatchEvent(new Event("parrel:post-created"));
    setTimeout(() => window.location.reload(), 300);
  };

  // Interested and Not interested work on the whole post: Not interested takes it out of the feed, Interested brings it back
  const notInterested = async () => {
    if (!me) return needLogin();
    const { error } = await supabase.from("hidden_posts").insert({ user_id: me, post_id: postId });
    if (error && error.code !== "23505") { console.error(error); return setToast("Could not update this. Try again."); }
    forgetPost(postId);
    window.dispatchEvent(new CustomEvent("parrel:post-hidden", { detail: postId }));
    setToast("Hidden from your feed");
    if (pos < seq.length - 1) goPost(1); else onClose();
  };
  const interested = async () => {
    if (!me) return needLogin();
    const { error } = await supabase.from("hidden_posts").delete().eq("user_id", me).eq("post_id", postId);
    if (error) { console.error(error); return setToast("Could not update this. Try again."); }
    window.dispatchEvent(new CustomEvent("parrel:post-restored", { detail: postId }));
    setToast("Got it, you will see more like this");
  };

  // Press and hold on a video opens the Playback popup. Your own post offers Share, Copy link and Delete instead.
  // The same list as the post card's menu, so both always match. Playback is only here, in the preview.
  const editPost = () => { router.push(`/post/${postId}/edit`); };
  const saveAction: MenuAction = { label: flags.saved ? "Unsave post" : "Save post", icon: Ico.save, onClick: save };
  const baseActions: MenuAction[] = isOwn
    ? [
        { label: "Edit post", icon: Ico.edit, onClick: editPost },
        { label: "Delete post", icon: Ico.trash, danger: true, onClick: remove },
      ]
    : [
        ...(followed ? [] : [{ label: "Interested", icon: Ico.check, onClick: interested }]),
        { label: "Not interested", icon: Ico.cross, onClick: notInterested },
        { label: "Report", icon: Ico.flag, danger: true, onClick: report },
      ];
  // The three dot menu has Playback too, but only in the video preview
  const menuActions: MenuAction[] = video ? [{ label: "Playback", icon: Ico.playback, onClick: () => setPanel("playback") }, ...baseActions] : baseActions;
  const closePlayback = () => { setPanel(null); if (resumeAfter.current) { resumeAfter.current = false; vEl?.play().catch(() => {}); } };

  if (!post || !current) return null;
  const dock = dark || video ? "rgba(0,0,23,.97)" : "rgba(251,248,241,.97)";

  // Light and dark looks. Photos and videos sit on the page colour of the current theme.
  const T = dark || video
    ? { bg: "#000017", fg: "#fff", dim: "rgba(255,255,255,.55)", soft: "rgba(255,255,255,.12)", line: "rgba(255,255,255,.12)", panel: "rgba(10, 8, 75,.66)", fade: "rgba(0, 0, 23,.7)", primary: "#fff", onPrimary: "#000017" }
    : { bg: "#FBF8F1", fg: "#1D1418", dim: "rgba(29,20,24,.55)", soft: "rgba(29,20,24,.08)", line: "rgba(29,20,24,.12)", panel: "rgba(255,253,248,.86)", fade: "rgba(251,248,241,.8)", primary: "#5a001e", onPrimary: "#fff" };
  const dragFade = pos === 0 && drag.y > 0 ? Math.max(0.35, 1 - drag.y / 420) : 1;
  const count = "text-[14px] font-bold tabular-nums leading-none";
  const btn = "flex items-center gap-1.5 press h-11 min-w-[40px]";
  const canUp = video && pos > 0;
  const iconStroke = (on?: boolean, color = "") => ({ className: `w-[26px] h-[26px] ${color}`, fill: on ? "currentColor" : "none", stroke: "currentColor", viewBox: "0 0 24 24", strokeWidth: 2.7 });
  const engagementButton = "press rounded-full focus-visible:outline-2 focus-visible:outline-offset-2";
  const round = { background: T.soft, border: `1px solid ${T.line}` } as React.CSSProperties;
  const glide = start.current ? "none" : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
  // The picture always fills the whole screen. The panel floats over it, and a tap hides the panel to show everything.
  // The picture is fitted to the top, left and right edges of the screen and its bottom edge sits on the seek bar. A photo with the display cleared gets the whole screen.
  // The picture never moves when the display is cleared: the space above the dock stays exactly the same, so a photo does not
  // drop or resize, and a video keeps its place. The cleared dock is drawn at the same height as the engagement dock.
  const padTop = "0px";
  const padBottom = `${panelH}px`;
  const slots = [pos - 1, pos, pos + 1].filter((i) => i >= 0 && i < seq.length);

  return createPortal(
    <div className="fixed inset-0 z-[300] select-none anim-fade" style={{ opacity: dragFade, background: T.bg, color: T.fg, touchAction: "none" }} onWheel={wheel} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* Stage: the current video with the previous and next one waiting just above and below it */}
      <div className="absolute inset-0 overflow-hidden" style={{ touchAction: "none" }}>
        {slots.map((i) => {
          const id = seq[i];
          const p = getFeedPost(id);
          if (!p) return null;
          const rel = i - pos;
          const cur = rel === 0;
          const mi = cur ? index : firstVideoIndex(id);
          const ty = `calc(${(rel - settle) * 100}% + ${settle ? 0 : drag.y}px)`;
          return (
            <div key={i} className="vpage" style={{ transform: `translate3d(0, ${ty}, 0)`, transition: glide }} aria-hidden={!cur}>
              <div className="absolute inset-x-0" style={{ top: padTop, bottom: padBottom }}>
                <div className="absolute inset-0 flex" style={{ transform: `translate3d(calc(${-mi * 100}% + ${cur ? drag.x : 0}px), 0, 0)`, transition: glide }}>
                  {p.urls.map((src, k) => (
                    <div key={k} className="relative w-full h-full shrink-0 flex items-center justify-center">
                      {isVideoUrl(src)
                        ? <LayerVideo src={src} active={cur && k === mi} muted={muted} rate={effRate} loopIt={!autoScroll} onEnded={() => goPost(1)} onEl={setVEl} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
                        : <CachedImage src={src} alt="" draggable={false} priority={cur && k === mi} className="max-w-full max-h-full w-full h-full object-contain" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Paused marker */}
      {video && !playing && !seeking && (
        <div className="pointer-events-none absolute inset-x-0 flex items-center justify-center" style={{ top: padTop, bottom: padBottom }}>
          <div className="w-[76px] h-[76px] rounded-full flex items-center justify-center anim-pop" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
            <svg className="w-9 h-9 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </div>
        </div>
      )}

      {/* Top: close, position, mute. Stays when the panel is hidden, so there is always a way out. */}
      <div data-no-tap className={`absolute top-0 inset-x-0 px-4 pb-5 flex items-center justify-between pointer-events-none transition-opacity ${cleanView ? "opacity-0 invisible" : "opacity-100"}`} style={{ paddingTop: "max(0.9rem, env(safe-area-inset-top, 0px))", background: panelOpen ? `linear-gradient(to bottom, ${T.fade}, transparent)` : "transparent" }}>
        <button onClick={() => { haptics.tap(); onClose(); }} aria-label="Close" className="pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center press" style={round}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        {urls.length > 1 ? (
          <div className="flex items-center gap-1.5 px-3 h-8 rounded-full" style={round}>
            {urls.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5" : "w-1.5 opacity-40"}`} style={{ background: T.fg }} />)}
          </div>
        ) : <span />}
        <button onClick={() => { haptics.tap(); setPanel("menu"); }} aria-label="Post actions" className="pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center press" style={round}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d={Ico.more} /></svg>
        </button>
      </div>

      {/* Desktop arrows between the pictures of a post */}
      {index > 0 && <button data-no-tap onClick={() => goMedia(-1)} aria-label="Previous" className="hidden md:flex absolute left-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full items-center justify-center press" style={round}><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M15 19l-7-7 7-7" /></svg></button>}
      {index < urls.length - 1 && <button data-no-tap onClick={() => goMedia(1)} aria-label="Next" className="hidden md:flex absolute right-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full items-center justify-center press" style={round}><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M9 5l7 7-7 7" /></svg></button>}

      {/* Desktop: up and down between videos */}
      {video && (
        <div data-no-tap className="hidden md:flex absolute right-5 bottom-[260px] flex-col gap-2">
          {canUp && <button onClick={() => goPost(-1)} aria-label="Previous video" className="w-11 h-11 rounded-full flex items-center justify-center press" style={round}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 15l7-7 7 7" /></svg></button>}
          <button onClick={() => goPost(1)} aria-label="Next video" className="w-11 h-11 rounded-full flex items-center justify-center press" style={round}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M19 9l-7 7-7-7" /></svg></button>
        </div>
      )}

      {/* Bottom: who posted it and the caption, then the dock. The dock holds the seek line (videos) and the engagement buttons, drawn like the post card. */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col text-white">
        {!cleanView && (
          <div data-no-tap className="px-3.5 pb-3 pt-12" style={{ background: "linear-gradient(to top, rgba(0,0,23,.72), transparent)", textShadow: "0 1px 6px rgba(0,0,0,.6)" }}>
            <div className="flex items-center gap-2.5 min-h-[40px]">
              <Link href={`/user/${post.author.username}`} className="shrink-0"><Avatar url={post.author.avatar_url} name={post.author.username} size={36} ring={false} /></Link>
              <Link href={`/user/${post.author.username}`} className="min-w-0 font-extrabold text-[15px] truncate">@{post.author.username || "user"}</Link>
              {/* Same size before and after it loads, so nothing jumps */}
              {post.userId && (
                <span className="shrink-0 h-8 min-w-[84px] inline-flex">
                  {ready && !isOwn && (
<FollowPill size="sm" on={!!followed} onClick={toggleFollow} />
                  )}
                </span>
              )}
            </div>
            {post.content && (
              <button onClick={() => setCapOpen((o) => !o)} className="mt-1.5 block w-full text-left">
                <p className={`text-[14px] leading-snug break-words whitespace-pre-wrap ${capOpen ? "max-h-[30dvh] overflow-y-auto" : "line-clamp-2"}`}><RichCaption text={post.content} /></p>
              </button>
            )}
          </div>
        )}
        <div ref={panelRef} data-no-tap className={`relative transition-opacity duration-200 ${cleanView ? "opacity-0 invisible pointer-events-none" : ""}`} style={{ background: dock, color: T.fg }}>
          {video && <SeekBar line video={vEl} light={false} onDrag={setSeeking} />}
          {/* Same buttons, same order as the post card: like, comment, repost, share, and save on the far right */}
          <div className="px-4 md:px-8 pt-3 pb-1.5 flex items-center gap-7 md:gap-12 md:max-w-[720px] md:mx-auto">
            <button onClick={like} aria-label={flags.liked ? "Unlike" : "Like"} aria-pressed={flags.liked} className={`flex items-center gap-1.5 ${engagementButton}`}>
              <span key={popKey} className={`relative inline-flex ${flags.liked && popKey ? "anim-heart" : ""}`}>
                <svg {...iconStroke(flags.liked, flags.liked ? "text-red-500" : "")} style={{ width: 25, height: 25 }}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.heart} /></svg>
              </span>
              {flags.likes > 0 && !(post.raw?.hide_like_count && !isOwn) && <span className="text-[14px] font-semibold tabular-nums">{formatCount(flags.likes)}</span>}
            </button>
            <button onClick={() => { haptics.tap(); setPanel("comments"); }} aria-label="Comments" className={`flex items-center gap-1.5 ${engagementButton}`}>
              <svg {...iconStroke()} style={{ width: 25, height: 25 }}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.comment} /></svg>
              {flags.comments > 0 && <span className="text-[14px] font-semibold tabular-nums">{formatCount(flags.comments)}</span>}
            </button>
            {!post.raw?.reposts_off && (
              <button onClick={repost} aria-label={flags.reposted ? "Undo repost" : "Repost"} aria-pressed={flags.reposted} className={`flex items-center gap-1.5 ${engagementButton}`}>
                <svg {...iconStroke(false, flags.reposted ? "text-green-400" : "")} style={{ width: 25, height: 25 }}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.repost} /></svg>
                {flags.reposts > 0 && !(post.raw?.hide_share_count && !isOwn) && <span className="text-[14px] font-semibold tabular-nums">{formatCount(flags.reposts)}</span>}
              </button>
            )}
            <button onClick={() => { haptics.tap(); setPanel("share"); }} aria-label="Share" className={engagementButton}>
              <svg {...iconStroke()} style={{ width: 25, height: 25 }}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.share} /></svg>
            </button>
            <span className="flex-1" />
            <button onClick={save} aria-label={flags.saved ? "Remove from saved" : "Save"} aria-pressed={flags.saved} className={engagementButton}>
              <svg {...iconStroke(flags.saved)} style={{ width: 25, height: 25 }}><path strokeLinecap="round" strokeLinejoin="round" d={Ico.save} /></svg>
            </button>
          </div>
          {/* The view count sits in the strip under the buttons that the home indicator already takes up, so the dock is no taller than before on iPhones */}
          <p className="px-4 md:px-8 md:max-w-[720px] md:mx-auto flex items-start pt-[2px] text-[12px] font-medium opacity-60 tabular-nums whitespace-nowrap" style={{ height: "max(22px, env(safe-area-inset-bottom, 0px))" }}>{formatCount(post.views)} {post.views === 1 ? "view" : "views"}</p>
        </div>
      </div>

      {/* Clear display: only the picture, a thin progress line, a close button and the play, speed and mute pill */}
      {cleanView && video && (
        <div data-no-tap className="absolute inset-x-0 bottom-0 z-[4] anim-fade flex flex-col" style={{ height: panelH, background: dock }}>
          {video && <SeekBar line showTimes={false} video={vEl} light={false} onDrag={setSeeking} />}
          <div className="px-5 pt-0.5 flex items-start justify-between">
            <button onClick={exitClear} aria-label="Show buttons" className="w-11 h-11 rounded-full flex items-center justify-center press backdrop-blur-xl" style={{ background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.14)", color: "#fff" }}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            {video && (
              <div className="h-11 rounded-full flex items-center backdrop-blur-xl overflow-hidden" style={{ background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.14)", color: "#fff" }}>
                <button onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} className="h-full w-14 flex items-center justify-center press">
                  {playing
                    ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                    : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
                </button>
                <span className="w-px h-5 bg-white/25" />
                <button onClick={() => { haptics.select(); setBoost(null); setRate((r) => SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length]); }} aria-label="Playback speed" className="h-full min-w-[56px] px-3 flex items-center justify-center text-[15px] font-bold tabular-nums press">{effRate}×</button>
                <span className="w-px h-5 bg-white/25" />
                <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} className="h-full w-14 flex items-center justify-center press">
                  <SpeakerIcon muted={muted} className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fast speed: shown while a side of the screen is held, and after sliding down locks it */}
      {boost && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-[6] anim-pop" style={{ bottom: panelH + 14 }}>
          <div className="h-10 px-4 rounded-full flex items-center gap-2 text-[14px] font-bold whitespace-nowrap backdrop-blur-xl" style={{ background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.14)", color: "#fff" }}>
            <span key={boost} className={boost === "locked" ? "anim-lock inline-flex" : "inline-flex"}>
              <svg className="w-4 h-4" fill={boost === "locked" ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.2}><rect x="5" y="11" width="14" height="9" rx="2" /><path strokeLinecap="round" d={boost === "locked" ? "M8 11V8a4 4 0 018 0v3" : "M8 11V8a4 4 0 017.5-2"} /></svg>
            </span>
            {boost === "locked" ? "2X speed locked" : "2X speed"}
          </div>
        </div>
      )}

      {/* Toasts sit at the bottom, just above the panel (or on the bottom edge when the panel is hidden), never over the picture */}
      {toast && (
        <div className="absolute left-1/2 -translate-x-1/2 px-5 min-h-[44px] flex items-center rounded-full text-[13.5px] toast-pill anim-pop z-[5] max-w-[90vw]" style={{ bottom: panelOpen ? panelH + 22 : "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}>{toast}</div>
      )}

      {panel === "comments" && <CommentsSheet disabled={!!post.raw?.comments_off} postId={post.id} ownerId={post.userId} me={me} onClose={() => setPanel(null)} onCount={(n) => patch(post.id, { comments: n })} onNeedLogin={needLogin} />}
      {panel === "playback" && <PlaybackSheet rate={rate} onRate={setRate} autoScroll={autoScroll} onAutoScroll={setAutoScroll} muted={muted} onMuted={(on) => applyMute(vEl, on)} onClearDisplay={enterClear} onClose={closePlayback} />}
      {panel === "menu" && <ActionSheet plain actions={menuActions} onClose={() => setPanel(null)} />}
      {panel === "share" && <ShareModal z={450} path={`/post/${post.id}`} title="Share post" preview={{ image: urls[0], subtitle: `@${post.author.username || "user"}`, title: post.content || undefined }} onClose={() => setPanel(null)} />}
    </div>,
    document.body
  );
}

// One video in the pager. The current one plays, the next and previous ones are loaded and show their first frame,
// so moving to them never starts from a blank screen. The same element carries on playing when it becomes the current one.
function LayerVideo({ src, active, muted, rate, loopIt, onEnded, onEl, onPlay, onPause }: { src: string; active: boolean; muted: boolean; rate: number; loopIt: boolean; onEnded: () => void; onEl: (v: HTMLVideoElement | null) => void; onPlay: () => void; onPause: () => void }) {
  // The device copy is only made after the video can play through, so saving it never slows the first play
  const { src: local, onLoaded } = useLocalSrc(src, { video: true, save: false });
  const ref = useRef<HTMLVideoElement>(null);
  const mutedRef = useRef(muted);
  const rateRef = useRef(rate);

  useLayoutEffect(() => {
    mutedRef.current = muted;
    rateRef.current = rate;
  });

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) {
      onEl(v);
      v.muted = mutedRef.current;
      v.playbackRate = rateRef.current;
      v.play().catch((err) => { if (err?.name === "NotAllowedError") { v.muted = true; v.play().catch(() => {}); } });
    } else {
      v.pause();
      try { v.currentTime = 0.001; } catch { /* not ready yet */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, local]);

  if (!local) return null;
  return (
    <video
      ref={ref}
      src={local}
      loop={loopIt}
      onEnded={() => { if (active && !loopIt) onEnded(); }}
      playsInline
      muted
      // Only the video on screen loads in full. The ones above and below only load their first frame, so they never slow it down.
      preload={active ? "auto" : "metadata"}
      onCanPlayThrough={() => { if (active) setTimeout(() => keepMedia(src, true), 800); }}
      onCanPlay={(e) => { if (active) { const v = e.currentTarget; v.muted = mutedRef.current; v.play().catch(() => {}); } }}
      onLoadedData={(e) => { onLoaded(); if (active) { const v = e.currentTarget; v.muted = mutedRef.current; v.play().catch((err) => { if (err?.name === "NotAllowedError") { v.muted = true; v.play().catch(() => {}); } }); } }}
      onPlay={() => { if (active) onPlay(); }}
      onPause={() => { if (active) onPause(); }}
      className="max-w-full max-h-full w-full h-full object-contain"
      style={{ objectPosition: "center center" }}
    />
  );
}

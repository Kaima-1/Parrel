"use client";

import LoadingGate from "@/components/ui/LoadingGate";
import { SinglePostSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser, loginUrl } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import RichCaption from "@/components/ui/RichCaption";
import ActionSheet from "@/components/ui/ActionSheet";
import type { MenuAction } from "@/types/ui";
import { first } from "@/lib/first";
import ShareModal from "@/components/ui/ShareModal";
import MediaViewer from "@/components/media/MediaViewer";
import CachedImage from "@/components/ui/CachedImage";
import { confirmAsk, confirmUnfollow } from "@/lib/confirm";
import { forgetPost } from "@/lib/cache";
import { formatCount } from "@/lib/mediaFeed";
import { getFollowingIds, hydratePosts, isVideoUrl, notify, setFollow } from "@/lib/social";
import { rememberAttached, useAttachedProduct } from "@/lib/postProducts";
import { timeAgo } from "@/lib/time";
import { haptics } from "@/lib/haptics";
import { formatPrice } from "@/lib/format";
import FollowPill from "@/components/ui/FollowPill";
import CharMeter from "@/components/ui/CharMeter";
import { MAX_CAPTION } from "@/lib/posts";

const I = {
  back: "M15 19l-7-7 7-7",
  heart: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  comment: "M8 11.5h.01M12 11.5h.01M16 11.5h.01M12 3.5c-5 0-9 3.6-9 8 0 1.9.7 3.6 1.9 5-.2 1.5-.8 2.6-1.6 3.3 1.8.1 3.5-.4 4.7-1.4 1.2.4 2.6.7 4 .7 5 0 9-3.6 9-8s-4-8-9-8z",
  repost: "M4.5 9.5A4.5 4.5 0 0 1 9 5h9.5m0 0-3-3m3 3-3 3M19.5 14.5A4.5 4.5 0 0 1 15 19H5.5m0 0 3 3m-3-3 3-3",
  save: "M6.5 3h11A3.5 3.5 0 0 1 21 6.5V19c0 1.3-1.4 2.1-2.5 1.4L12 16.9l-6.5 3.5C4.4 21.1 3 20.3 3 19V6.5A3.5 3.5 0 0 1 6.5 3z",
  share: "M4.5 11v7A3 3 0 0 0 7.5 21h9a3 3 0 0 0 3-3v-7M8 7.5l4-4 4 4M12 3.5V15",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  pin: "M12 21s-7-5.6-7-11a7 7 0 1114 0c0 5.4-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12M6 18L18 6",
  link: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  flag: "M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  play: "M8 5v14l11-7z",
};
const Svg = ({ d, on = false, cls = "w-[22px] h-[22px]", sw = 1.8 }: { d: string; on?: boolean; cls?: string; sw?: number }) => (
  <svg className={cls} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

type Pick = { id: string; title: string; price: number; image: string | null };
const Chevron = () => <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;

/** When someone is on a hashtag or has a long name, the page still breaks the words and never overflows */
function fullDate(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} \u00b7 ${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

// A post opened on its own, laid out as a conversation: the post in large type, its numbers, one row of actions,
// a reply box, and then the replies as a thread with lines connecting them.
// In edit mode the same page shows a caption field and a product picker, and Done saves them.
export default function PostDetail({ id, editing = false }: { id: string; editing?: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [post, setPost] = useState<any>(null);
  // Opened from a "tagged you" notification: only the post, no reply box
  const [viewOnly, setViewOnly] = useState(false);
  useEffect(() => { try { setViewOnly(new URLSearchParams(window.location.search).get("from") === "tag"); } catch { /* ignore */ } }, []);
  const [me, setMe] = useState<any>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "denied">("loading");
  const [comments, setComments] = useState<any[]>([]);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "menu" | "share">(null);
  const [toast, setToast] = useState("");
  const attached = useAttachedProduct(id);

  // Edit mode: the caption draft and the product attached to the post
  const [draft, setDraft] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [storeId, setStoreId] = useState<string | null>(null);
  const [product, setProduct] = useState<Pick | null>(null);
  const [originalProduct, setOriginalProduct] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Pick[] | null>(null);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const captionRef = useRef<HTMLTextAreaElement>(null);

  // Edit mode: the post options ported from the new-post page
  const [location, setLocation] = useState("");
  const [originalLoc, setOriginalLoc] = useState("");
  const [locSheet, setLocSheet] = useState(false);
  const [locDraft, setLocDraft] = useState("");
  const [commentsOff, setCommentsOff] = useState(false);
  const [oCommentsOff, setOCommentsOff] = useState(false);
  const [hideLikes, setHideLikes] = useState(false);
  const [oHideLikes, setOHideLikes] = useState(false);
  const [hideShares, setHideShares] = useState(false);
  const [oHideShares, setOHideShares] = useState(false);
  const [repostsOff, setRepostsOff] = useState(false);
  const [oRepostsOff, setORepostsOff] = useState(false);
  const [hideFromProfile, setHideFromProfile] = useState(false);
  const [oHideFromProfile, setOHideFromProfile] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2200); };
  const needLogin = () => { window.location.href = loginUrl(`/post/${id}`); };

  const loadComments = useCallback(async () => {
    const { data } = await supabase.from("comments").select("*, profiles ( id, username, display_name, avatar_url )").eq("post_id", id).order("created_at", { ascending: true });
    const rows = data || [];
    const ids = rows.map((c: any) => c.id);
    const { data: cl } = ids.length ? await supabase.from("comment_likes").select("*").in("comment_id", ids) : { data: [] as any[] };
    setComments(rows.map((c: any) => ({ ...c, profiles: first(c.profiles), likes: (cl || []).filter((x: any) => x.comment_id === c.id) })));
  }, [id, supabase]);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    setMe(user);
    const { data } = await supabase.from("posts").select("*, profiles ( display_name, username, avatar_url )").eq("id", id).maybeSingle();
    if (!data) return setState("missing");
    if (editing) {
      if (!user) return router.replace("/login");
      if (data.user_id !== user.id) return setState("denied");
    }
    const [hydrated] = await hydratePosts(supabase, [data]);
    setPost({ ...hydrated, profiles: first(hydrated.profiles) });
    if (user) {
      setFollowingIds(await getFollowingIds(supabase, user.id));
    }
    if (editing) {
      setDraft(data.content || "");
      setOriginalText(data.content || "");
      const loc = data.location || "";
      setLocation(loc); setOriginalLoc(loc);
      setCommentsOff(!!data.comments_off); setOCommentsOff(!!data.comments_off);
      setHideLikes(!!data.hide_like_count); setOHideLikes(!!data.hide_like_count);
      setHideShares(!!data.hide_share_count); setOHideShares(!!data.hide_share_count);
      setRepostsOff(!!data.reposts_off); setORepostsOff(!!data.reposts_off);
      setHideFromProfile(!!data.hide_from_profile); setOHideFromProfile(!!data.hide_from_profile);
      const [{ data: st }, { data: link }] = await Promise.all([
        supabase.from("stores").select("id").eq("owner_id", user!.id).maybeSingle(),
        supabase.from("post_products").select("product_id, products ( id, title, price, image_urls )").eq("post_id", id).order("sort_order").limit(1),
      ]);
      setStoreId(st?.id || null);
      const row: any = (link || [])[0];
      const p = row ? (Array.isArray(row.products) ? row.products[0] : row.products) : null;
      if (p) { setProduct({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null }); setOriginalProduct(p.id); }
    }
    setState("ready");
    loadComments();
  }, [id, supabase, loadComments, editing, router]);
  useEffect(() => { load(); }, [load]);

  // The caption field grows with the text, like the caption on the post page
  useEffect(() => { const el = captionRef.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }, [draft, state]);

  const uid: string | undefined = me?.id;
  const likes = post?.likes || [];
  const liked = !!uid && likes.some((l: any) => l.user_id === uid);
  const saved = !!uid && (post?.saves || []).some((s: any) => s.user_id === uid);
  const reposted = !!uid && (post?.reposts || []).some((r: any) => r.user_id === uid);
  const isOwn = !!uid && post?.user_id === uid;
  const following = followingIds.includes(post?.user_id);
  const urls: string[] = post?.image_urls || (post?.image_url ? [post.image_url] : []);

  const changed = editing && (draft.trim() !== originalText.trim() || (product?.id || null) !== originalProduct || location.trim() !== originalLoc.trim() ||
    commentsOff !== oCommentsOff || hideLikes !== oHideLikes || hideShares !== oHideShares || repostsOff !== oRepostsOff || hideFromProfile !== oHideFromProfile);
  const leave = (fallback: string) => { if (window.history.length > 1) router.back(); else router.push(fallback); };
  const back = async () => {
    if (saving) return;
    if (editing && changed && !(await confirmAsk({ title: "Discard your changes?", confirmLabel: "Discard", danger: true }))) return;
    leave(editing ? `/post/${id}` : "/");
  };

  const openPicker = async () => {
    haptics.tap();
    setPicker(true);
    if (catalog || !storeId) return;
    const { data } = await supabase.from("products").select("id, title, price, image_urls").eq("store_id", storeId).eq("published", true).order("created_at", { ascending: false }).limit(80);
    setCatalog((data || []).map((p: any) => ({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null })));
  };

  const save = async () => {
    if (!editing || !me?.id || saving || !changed) return;
    setSaving(true);
    setEditError("");
    try {
      const optionsChanged = location.trim() !== originalLoc.trim() ||
        commentsOff !== oCommentsOff || hideLikes !== oHideLikes || hideShares !== oHideShares ||
        repostsOff !== oRepostsOff || hideFromProfile !== oHideFromProfile;
      if (draft.trim() !== originalText.trim() || optionsChanged) {
        const { error } = await supabase.from("posts").update({
          content: draft.trim(),
          location: location.trim(),
          comments_off: commentsOff,
          hide_like_count: hideLikes,
          hide_share_count: hideShares,
          reposts_off: repostsOff,
          hide_from_profile: hideFromProfile,
        }).eq("id", id).eq("user_id", me.id);
        if (error) throw error;
      }
      if ((product?.id || null) !== originalProduct) {
        const { error: d } = await supabase.from("post_products").delete().eq("post_id", id);
        if (d) throw d;
        if (product) {
          const { error: i } = await supabase.from("post_products").insert({ post_id: id, product_id: product.id });
          if (i) throw i;
        }
        rememberAttached(id, product ? { id: product.id, title: product.title, price: product.price, image: product.image } : null);
      }
      window.dispatchEvent(new Event("parrel:post-created"));
      leave(`/post/${id}`);
    } catch (err) {
      console.error(err);
      setEditError("Could not save your changes. Please try again.");
      setSaving(false);
    }
  };

  const closeLoc = () => {
    setLocation(locDraft.trim());
    setLocDraft("");
    setLocSheet(false);
  };

  // Likes, saves and reposts update the screen first and are undone if the server says no
  const wantedRef = useRef<Record<string, boolean>>({});
  const runningRef = useRef<Record<string, boolean>>({});
  const toggle = (table: "likes" | "saves" | "reposts", list: any[], on: boolean) => {
    if (!uid) return needLogin();
    const key = table;
    // While an earlier tap on the same button is still saving, the newest tap decides the final state
    const wasOn = runningRef.current[key] ? wantedRef.current[key] : on;
    wantedRef.current[key] = !wasOn;
    setPost((p: any) => ({ ...p, [key]: wasOn ? (p[key] || list).filter((x: any) => x.user_id !== uid) : [...(p[key] || list).filter((x: any) => x.user_id !== uid), { user_id: uid, post_id: id }] }));
    if (runningRef.current[key]) return;
    runningRef.current[key] = true;
    void (async () => {
      let confirmed = wasOn;
      try {
        while (confirmed !== wantedRef.current[key]) {
          const target = wantedRef.current[key];
          if (!target) {
            const { error } = await supabase.from(table).delete().eq("post_id", id).eq("user_id", uid);
            if (error) throw error;
          } else {
            const { error } = await supabase.from(table).insert({ post_id: id, user_id: uid });
            if (error) throw error;
            if (table === "likes") void notify(supabase, post.user_id, uid, "like", id);
            if (table === "reposts") void notify(supabase, post.user_id, uid, "repost", id);
          }
          confirmed = target;
        }
      } catch {
        wantedRef.current[key] = confirmed;
        setPost((p: any) => ({ ...p, [key]: confirmed ? [...(p[key] || []).filter((x: any) => x.user_id !== uid), { user_id: uid, post_id: id }] : (p[key] || []).filter((x: any) => x.user_id !== uid) }));
        say("That did not go through. Try again.");
      } finally { runningRef.current[key] = false; }
    })();
  };

  const toggleFollow = async () => {
    if (!uid) return needLogin();
    const name = post.profiles?.username || "this person";
    if (following && !(await confirmUnfollow(name))) return;
    setFollowingIds((f) => (following ? f.filter((x) => x !== post.user_id) : [...f, post.user_id]));
    try { await setFollow(supabase, uid, post.user_id, !following); } catch { say("Could not update follow."); }
  };

  const likeComment = async (c: any) => {
    if (!uid) return needLogin();
    const on = c.likes.some((l: any) => l.user_id === uid);
    setComments((cs) => cs.map((x) => (x.id === c.id ? { ...x, likes: on ? x.likes.filter((l: any) => l.user_id !== uid) : [...x.likes, { comment_id: c.id, user_id: uid }] } : x)));
    const { error } = on ? await supabase.from("comment_likes").delete().eq("comment_id", c.id).eq("user_id", uid) : await supabase.from("comment_likes").insert({ comment_id: c.id, user_id: uid });
    if (error) loadComments();
  };
  const deleteComment = async (c: any) => {
    if (!(await confirmAsk({ title: "Delete this reply?", body: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
    await supabase.from("comments").delete().eq("id", c.id).eq("user_id", uid);
    loadComments();
  };

  const copyLink = async () => { try { await navigator.clipboard.writeText(`${window.location.origin}/post/${id}`); say("Link copied"); } catch { say("Could not copy the link."); } };
  const menu: MenuAction[] = [
    { label: "Copy link", icon: I.link, onClick: copyLink },
    ...(!isOwn && post?.profiles ? [{ label: following ? "Unfollow" : "Follow", icon: I.user, onClick: toggleFollow } as MenuAction] : []),
    ...(!isOwn ? [{ label: "Report post", icon: I.flag, danger: true, onClick: async () => { if (!uid) return needLogin(); const { error } = await supabase.from("post_reports").insert({ post_id: id, reporter_id: uid, reason: "reported" }); say(error ? "Could not send the report." : "Thanks, we will look into it."); } } as MenuAction] : []),
    ...(isOwn ? [{ label: "Delete post", icon: I.trash, danger: true, onClick: async () => { if (!(await confirmAsk({ title: "Delete this post?", body: "It will be removed for everyone.", confirmLabel: "Delete", danger: true }))) return; const { error } = await supabase.from("posts").delete().eq("id", id).eq("user_id", uid); if (error) say("Could not delete the post."); else { forgetPost(id); router.push("/"); } } } as MenuAction] : []),
  ];

  // Replies: top level first, each with its own replies underneath
  const top = comments.filter((c) => !c.parent_id);
  const kids = (pid: string) => comments.filter((c) => c.parent_id === pid);
  const author = post?.profiles;

  const Row = ({ c, depth }: { c: any; depth: 0 | 1 }) => {
    const likedC = !!uid && c.likes.some((l: any) => l.user_id === uid);
    const children = depth === 0 ? kids(c.id) : [];
    return (
      <div className={`flex gap-3 px-4 pt-3 ${depth ? "pl-[3.75rem]" : ""}`}>
        <div className="flex flex-col items-center shrink-0">
          <Link href={`/user/${c.profiles?.username}`}><Avatar url={c.profiles?.avatar_url} name={c.profiles?.username || "?"} size={depth ? 32 : 40} ring={false} /></Link>
          {children.length > 0 && <span className="w-0.5 flex-1 mt-1.5 rounded-full bg-black/10 dark:bg-white/15" />}
        </div>
        <div className="min-w-0 flex-1 pb-3">
          <p className="text-[15px] leading-tight break-words"><Link href={`/user/${c.profiles?.username}`} className="font-bold">{c.profiles?.display_name || c.profiles?.username}</Link> <span className="text-gray-500">@{c.profiles?.username} &middot; {timeAgo(c.created_at)}</span></p>
          <p className="text-[15.5px] leading-snug mt-1 whitespace-pre-wrap break-words"><RichCaption text={c.content} /></p>
          <div className="flex items-center gap-6 mt-2 text-gray-500">
            {depth === 0 && <span className="flex items-center gap-1.5 text-[13px]" aria-label={`${children.length} replies`}><Svg d={I.comment} cls="w-[18px] h-[18px]" />{children.length || ""}</span>}
            <button onClick={() => likeComment(c)} aria-pressed={likedC} className={`flex items-center gap-1.5 text-[13px] press ${likedC ? "text-red-500" : ""}`} aria-label="Like reply"><Svg d={I.heart} on={likedC} cls="w-[18px] h-[18px]" />{c.likes.length || ""}</button>
            {uid && (c.user_id === uid || isOwn) && <button onClick={() => deleteComment(c)} className="text-[13px] press" aria-label="Delete reply"><Svg d={I.trash} cls="w-[17px] h-[17px]" /></button>}
          </div>
          {children.map((k) => <div key={k.id} className="-ml-[3.75rem] md:-ml-[3.75rem]"><Row c={k} depth={1} /></div>)}
        </div>
      </div>
    );
  };

  const grid = urls.length >= 4 ? "grid-cols-2 grid-rows-2" : urls.length === 3 ? "grid-cols-2 grid-rows-2" : urls.length === 2 ? "grid-cols-2" : "grid-cols-1";

  return (
    <div className="ui-page flex flex-col md:flex-row min-h-[100dvh]">
      <Navbar hideTopBar hideBottom={editing} />
      <main className={`flex-1 min-w-0 ${editing ? "pb-32 md:pb-32" : "pb-28 md:pb-10"}`}>
        <div className="ui-header ui-header-safe sticky top-0 z-30 flex items-center gap-4">
          <button onClick={back} aria-label="Back" className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center active:bg-black/10 dark:active:bg-white/10"><Svg d={I.back} cls="w-6 h-6" /></button>
          <h1 className="text-[20px] font-extrabold tracking-tight">{editing ? "Edit post" : "Post"}</h1>
        </div>

        <div className="w-full max-w-[640px] mx-auto md:border-x md:border-[var(--card-edge)] min-h-[70dvh]">
          {state === "loading" && <LoadingGate><SinglePostSkeleton /></LoadingGate>}
          {(state === "missing" || state === "denied") && (
            <div className="text-center py-20 px-6">
              <p className="text-gray-500 mb-5">{state === "denied" ? "You can only edit your own posts." : "This post is not available. It may have been deleted."}</p>
              {state === "denied" ? <button onClick={back} className="ui-btn h-11 px-6 text-sm">Go back</button> : <Link href="/" className="ui-btn h-11 px-6 text-sm">Back to home</Link>}
            </div>
          )}

          {state === "ready" && post && (
            <>
              <article className="px-4 pt-4">
                <div className="flex items-start gap-3">
                  <Link href={`/user/${author?.username}`} className="shrink-0"><Avatar url={author?.avatar_url} name={author?.username || "?"} size={48} ring={false} /></Link>
                  <Link href={`/user/${author?.username}`} className="min-w-0 flex-1 leading-tight pt-0.5">
                    <span className="block font-extrabold text-[16px] break-words">{author?.display_name || author?.username}</span>
                    <span className="block text-[14.5px] text-gray-500 break-words">@{author?.username}</span>
                  </Link>
                  {!isOwn && uid && <FollowPill on={!!following} onClick={toggleFollow} />}
                  <button onClick={() => setSheet("menu")} aria-label="Post options" className="w-9 h-9 -mr-2 rounded-full flex items-center justify-center text-gray-500 active:bg-black/10 dark:active:bg-white/10 shrink-0"><Svg d={I.more} /></button>
                </div>

                {editing ? (
                  <>
                    <textarea ref={captionRef} value={draft} onChange={(e) => setDraft(e.target.value.slice(0, MAX_CAPTION))} rows={1} placeholder="Write a caption..." aria-label="Caption" className="mt-3 block w-full bg-transparent outline-none resize-none text-[20px] leading-[1.35] placeholder:text-gray-400 whitespace-pre-wrap break-words" />
                    <div className="flex justify-end"><CharMeter used={draft.length} max={MAX_CAPTION} /></div>
                  </>
                ) : post.content ? (
                  <p className="mt-3 text-[20px] leading-[1.35] whitespace-pre-wrap break-words"><RichCaption text={post.content} /></p>
                ) : null}

                {urls.length > 0 && (
                  <div className={`mt-3 grid ${grid} gap-0.5 rounded-[20px] overflow-hidden border border-[var(--card-edge)] ${urls.length === 1 ? "" : "aspect-[16/10]"}`}>
                    {urls.slice(0, 4).map((u, i) => (
                      <button key={u} onClick={() => { haptics.tap(); setViewer(i); }} className={`relative bg-black/10 dark:bg-white/10 overflow-hidden ${urls.length === 3 && i === 0 ? "row-span-2" : ""}`} aria-label={`Open media ${i + 1}`}>
                        {isVideoUrl(u) ? (
                          <>
                            <video src={`${u}#t=0.1`} preload="metadata" muted playsInline className={`w-full ${urls.length === 1 ? "max-h-[70dvh] object-cover" : "h-full object-cover"}`} />
                            <span className="absolute inset-0 flex items-center justify-center"><span className="w-14 h-14 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center"><Svg d={I.play} on cls="w-7 h-7 text-white ml-0.5" /></span></span>
                          </>
                        ) : (
                          <CachedImage src={u} alt="" draggable={false} className={`w-full ${urls.length === 1 ? "max-h-[70dvh] object-cover" : "h-full object-cover"}`} />
                        )}
                        {urls.length > 4 && i === 3 && <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-2xl font-bold">+{urls.length - 4}</span>}
                      </button>
                    ))}
                  </div>
                )}

                {editing ? (
                  product ? (
                    <div className="mt-3 rounded-2xl border border-[var(--card-edge)] overflow-hidden">
                      <div className="flex items-center gap-3 p-2.5 pr-4">
                        <span className="w-14 h-14 rounded-xl overflow-hidden bg-black/10 dark:bg-white/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                        <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-[var(--accent)]">Shop this post</span><span className="block text-[15px] font-semibold break-words leading-tight">{product.title}</span></span>
                        <span className="font-extrabold text-[15px] shrink-0">{formatPrice(product.price)}</span>
                      </div>
                      <div className="flex border-t border-[var(--card-edge)] divide-x divide-[var(--card-edge)]">
                        <button onClick={openPicker} className="flex-1 h-11 text-[13.5px] font-bold text-[var(--accent)] press">Change product</button>
                        <button onClick={() => { haptics.select(); setProduct(null); }} className="flex-1 h-11 text-[13.5px] font-bold text-red-500 press">Remove</button>
                      </div>
                    </div>
                  ) : storeId ? (
                    <button onClick={openPicker} className="mt-3 w-full flex items-center gap-3 p-2.5 pr-4 rounded-2xl border border-[var(--card-edge)] text-left active:bg-black/5 dark:active:bg-white/5">
                      <span className="w-14 h-14 rounded-xl bg-black/10 dark:bg-white/10 shrink-0" />
                      <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-[var(--accent)]">Shop this post</span><span className="block text-[15px] font-semibold">Attach a product</span></span>
                      <Chevron />
                    </button>
                  ) : (
                    <p className="mt-3 text-[13.5px] text-gray-500">Open a store to attach products to your posts.</p>
                  )
                ) : attached ? (
                  <Link href={`/product/${attached.id}`} className="mt-3 flex items-center gap-3 p-2.5 pr-4 rounded-2xl border border-[var(--card-edge)] active:opacity-70">
                    <span className="w-14 h-14 rounded-xl overflow-hidden bg-black/10 dark:bg-white/10 shrink-0">{attached.image && <img src={attached.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-[var(--accent)]">Shop this post</span><span className="block text-[15px] font-semibold break-words leading-tight">{attached.title}</span></span>
                    {attached.price != null && <span className="font-extrabold text-[15px] shrink-0">{formatPrice(attached.price)}</span>}
                  </Link>
                ) : null}

                {editing && state === "ready" && (
                  <div className="mt-3 ui-card-sm overflow-hidden divide-y divide-[var(--card-edge)]">
                    <button onClick={() => { haptics.tap(); setLocDraft(location); setLocSheet(true); }} className="w-full flex items-center gap-4 px-4 min-h-[58px] text-left active:bg-black/5 dark:active:bg-white/5">
                      <Svg d={I.pin} cls="w-6 h-6 shrink-0" /><span className="flex-1 text-[16.5px] font-semibold">Add location</span>{location ? <span className="text-[14px] text-gray-500 truncate max-w-[40%]">{location}</span> : null}<Chevron />
                    </button>
                    <button onClick={() => { haptics.tap(); setMoreOpen((v) => !v); }} aria-expanded={moreOpen} className="w-full flex items-center gap-4 px-4 min-h-[58px] text-left active:bg-black/5 dark:active:bg-white/5">
                      <Svg d={I.more} cls="w-6 h-6 shrink-0" /><span className="flex-1 text-[16.5px] font-semibold">More options</span>
                      <svg className={`w-5 h-5 text-gray-400 shrink-0 transition-transform duration-300 ${moreOpen ? "rotate-90" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={I.right} /></svg>
                    </button>
                    <div className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ gridTemplateRows: moreOpen ? "1fr" : "0fr" }}>
                      <div className="overflow-hidden min-h-0">
                        <div className="px-4 pb-2 pt-1">
                          {([
                            ["Turn off commenting", commentsOff, () => setCommentsOff((v) => !v)],
                            ["Hide like count on this post", hideLikes, () => setHideLikes((v) => !v)],
                            ["Hide repost count on this post", hideShares, () => setHideShares((v) => !v)],
                            ["Turn off reposting", repostsOff, () => setRepostsOff((v) => !v)],
                            ["Hide from your profile", hideFromProfile, () => setHideFromProfile((v) => !v)],
                          ] as [string, boolean, () => void][]).map(([label, on, flip]) => (
                            <div key={label} className="flex items-center gap-4 min-h-[52px]">
                              <span className="flex-1 text-[15.5px] font-semibold">{label}</span>
                              <button role="switch" aria-checked={on} aria-label={label} tabIndex={moreOpen ? 0 : -1} onClick={() => { haptics.select(); flip(); }} className={`relative w-[50px] h-[30px] rounded-full transition-colors shrink-0 ${on ? "bg-[var(--accent)]" : "bg-gray-400/50"}`}>
                                <span className={`absolute top-[3px] w-6 h-6 rounded-full bg-white shadow transition-all ${on ? "left-[23px]" : "left-[3px]"}`} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <p className="mt-3 text-[14px] text-gray-500">{fullDate(post.created_at)}</p>
                {editing && <p className="mt-1 text-[13px] text-gray-500">Photos and videos stay as they are.</p>}
                {editing && editError && <p role="alert" className="mt-3 text-sm text-red-500">{editError}</p>}

                {post.comments_off && <p className="px-4 py-6 text-center text-sm text-gray-500">Replies are turned off for this post.</p>}

                <div className="flex items-center justify-between w-full border-b border-[var(--card-edge)] mt-0.5">
                  <div className="flex items-center gap-3.5">
                    {!(post.hide_like_count && !isOwn) && (
                      <button onClick={() => { if (!liked) haptics.like(); toggle("likes", likes, liked); }} aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked} className="flex items-center gap-1 press min-h-[40px] min-w-[36px]">
                        <Svg d={I.heart} on={liked} sw={2.7} cls="w-[25px] h-[25px] text-gray-900 dark:text-gray-100" />
                        <span className="text-[14px] font-bold text-left tabular-nums whitespace-nowrap leading-none">{formatCount(likes.length)}</span>
                      </button>
                    )}
                    {!viewOnly && (
                      <span className="flex items-center gap-1 min-h-[40px] min-w-[36px]">
                        <Svg d={I.comment} sw={2.7} cls="w-[25px] h-[25px] text-gray-900 dark:text-gray-100" />
                        {top.length > 0 && <span className="text-[14px] font-bold text-left tabular-nums whitespace-nowrap leading-none">{formatCount(top.length)}</span>}
                      </span>
                    )}
                    {!post.reposts_off && (
                      <button onClick={() => toggle("reposts", post.reposts || [], reposted)} aria-label={reposted ? "Undo repost" : "Repost"} aria-pressed={reposted} className={`flex items-center gap-1 press min-h-[40px] min-w-[36px] ${reposted ? "text-emerald-500" : "text-gray-900 dark:text-gray-100"}`}>
                        <Svg d={I.repost} on={reposted} sw={2.7} cls="w-[25px] h-[25px]" />
                        <span className="text-[14px] font-bold text-left tabular-nums whitespace-nowrap leading-none">{formatCount((post.reposts || []).length)}</span>
                      </button>
                    )}
                    <button onClick={() => setSheet("share")} aria-label="Share" className="flex items-center gap-1 press min-h-[40px] min-w-[36px]">
                      <Svg d={I.share} sw={2.7} cls="w-[25px] h-[25px] text-gray-900 dark:text-gray-100" />
                    </button>
                  </div>
                  <button onClick={() => toggle("saves", post.saves || [], saved)} aria-label={saved ? "Remove from saved" : "Save"} aria-pressed={saved} className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center press">
                    <Svg d={I.save} on={saved} sw={2.7} cls="w-[25px] h-[25px]" />
                  </button>
                </div>
                <p className="text-[12px] font-medium text-gray-500 -mt-0.5 pl-0.5" aria-label={`${post.views_count || 0} views`}>{formatCount(post.views_count || 0)} {post.views_count === 1 ? "view" : "views"}</p>
              </article>

              <div className="divide-y divide-[var(--card-edge)]">
                {top.map((c) => <div key={c.id}><Row c={c} depth={0} /></div>)}
              </div>
              {top.length === 0 && !post.comments_off && !viewOnly && <p className="px-4 py-10 text-center text-[15px] text-gray-500">No replies yet. Start the conversation.</p>}
            </>
          )}
        </div>
        {toast && <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] z-[120] px-5 min-h-[44px] flex items-center rounded-full text-[13.5px] toast-pill anim-pop">{toast}</div>}
      </main>
      {viewer !== null && post && <MediaViewer startPostId={post.id} startIndex={viewer} onClose={() => setViewer(null)} />}
      {sheet === "menu" && <ActionSheet plain title="Post" actions={menu} onClose={() => setSheet(null)} />}
      {sheet === "share" && post && <ShareModal path={`/post/${id}`} title="Share post" preview={{ image: urls.find((u) => !isVideoUrl(u)), subtitle: `@${author?.username || "user"}`, title: (editing ? draft : post.content) || undefined }} onClose={() => setSheet(null)} />}

      {picker && (
        <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onClick={() => setPicker(false)}>
          <div className="absolute inset-0 scrim anim-fade" />
          <div onClick={(e) => e.stopPropagation()} className="relative w-full md:max-w-[440px] max-h-[72dvh] overflow-y-auto overscroll-contain no-scrollbar glass-pop rounded-[28px] p-3 anim-sheet-calm md:anim-pop">
            <p className="text-center font-bold py-2">Choose a product</p>
            {catalog === null ? <p className="text-center text-sm text-gray-500 py-6">Loading...</p> : catalog.length === 0 ? <p className="text-center text-sm text-gray-500 py-6">No published products in your store yet.</p> : catalog.map((p) => (
              <button key={p.id} onClick={() => { haptics.select(); setProduct(p); setPicker(false); }} className="w-full flex items-center gap-3 px-2 py-2 rounded-2xl text-left active:bg-black/5 dark:active:bg-white/10">
                <span className="w-12 h-12 rounded-xl overflow-hidden bg-black/10 shrink-0">{p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{p.title}</span><span className="block text-sm text-gray-500">{formatPrice(p.price)}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}

      {locSheet && (
        <div className="vv-overlay z-[400] flex items-center justify-center px-4" onClick={closeLoc} role="dialog" aria-modal="true" aria-label="Add location">
          <div className="absolute inset-0 scrim anim-fade" />
          <div onClick={(e) => e.stopPropagation()} data-plain-cursor className="relative w-full max-w-[420px] glass-pop rounded-[28px] p-4 anim-pop">
            <p className="text-center font-bold mb-3">Add location</p>
            <div className="relative">
              <Svg d={I.pin} cls="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
              <input
                autoFocus
                value={locDraft}
                onChange={(e) => setLocDraft(e.target.value.slice(0, 80))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); closeLoc(); } }}
                enterKeyHint="done"
                autoComplete="off"
                autoCapitalize="words"
                placeholder="Where was this?"
                style={{ outline: "none", boxShadow: "none" }}
                className="w-full h-12 pl-11 pr-11 rounded-2xl bg-black/[0.06] dark:bg-white/10 text-[16px]"
              />
              {locDraft && <button onClick={() => setLocDraft("")} aria-label="Clear location" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gray-500 active:bg-black/10"><Svg d={I.close} cls="w-4 h-4" /></button>}
            </div>
            <button onClick={closeLoc} className="mt-4 w-full h-11 rounded-2xl bg-[var(--accent)] text-white font-extrabold press">Done</button>
          </div>
        </div>
      )}

      {editing && state === "ready" && (
        <div className="fixed inset-x-0 bottom-0 z-40">
          <div className="max-w-[640px] mx-auto px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)_+_0.85rem)] ui-header !border-b-0">
            <button onClick={save} disabled={saving || !changed} className="ui-btn w-full h-12 text-[16px] font-extrabold disabled:opacity-45">{saving ? "Saving" : "Done"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

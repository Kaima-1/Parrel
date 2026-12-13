"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { confirmAsk } from "@/lib/confirm";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { getFollowingIds } from "@/lib/social";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import { showToast } from "@/lib/toast";
import { createPost, MAX_CAPTION, MAX_POST_FILES } from "@/lib/posts";
import CharMeter from "@/components/ui/CharMeter";
import { CATEGORIES } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";
import VideoEditor from "@/features/media/VideoEditor";
import { haptics } from "@/lib/haptics";
import { readJson, writeJson } from "@/lib/storage";

const MAX_VARIATIONS = 8;

type Pick = { id: string; title: string; price: number; image: string | null };
type PostDraft = {
  text?: string;
  location?: string;
  commentsOff?: boolean;
  hideLikes?: boolean;
  hideShares?: boolean;
  repostsOff?: boolean;
  hideFromProfile?: boolean;
};

const I = {
  photo: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  tag: "M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z",
  plus: "M12 4v16m8-8H4",
  store: "M3 9l1-5h16l1 5M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M5 21V12m14 9V12M9 21v-5h6v5",
  edit: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  smile: "M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  close: "M6 18L18 6M6 6l12 12",
  left: "M15 19l-7-7 7-7",
  right: "M9 5l7 7-7 7",
};
const Ico = ({ d, className = "w-5 h-5", w = 1.9 }: { d: string; className?: string; w?: number }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={w} d={d} /></svg>
);

/**
 * The post page: one big preview of your media (swipe through it), a strip of small pictures to jump around, edit on every photo and video,
 * then the caption and what to add. Business accounts can attach a product or create one with simple variations (just photos).
 */
export default function CreatePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; video: boolean }[]>([]);
  const [active, setActive] = useState(0);
  const [posting, setPosting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "pick" | "new">(null);
  const [catalog, setCatalog] = useState<Pick[] | null>(null);
  const [product, setProduct] = useState<Pick | null>(null);
  const [draft, setDraft] = useState({ title: "", price: "", stock: "10", category: "" });
  const [variations, setVariations] = useState<File[]>([]);
  const [variationUrls, setVariationUrls] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [location, setLocation] = useState("");
  const [locSheet, setLocSheet] = useState(false);
  const [commentsOff, setCommentsOff] = useState(false);
  const [hideLikes, setHideLikes] = useState(false);
  const [hideShares, setHideShares] = useState(false);
  const [repostsOff, setRepostsOff] = useState(false);
  const [hideFromProfile, setHideFromProfile] = useState(false);
  const [fresh, setFresh] = useState(false); // the attached product is the new one from the form
  const [plusMenu, setPlusMenu] = useState(false);
  const [caret, setCaret] = useState(0);
  const [people, setPeople] = useState<any[]>([]);
  const [recentLocs, setRecentLocs] = useState<string[]>([]);
  const followIds = useRef<string[] | null>(null);
  const locRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const varRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const slides = useRef<HTMLDivElement>(null);
  const business = me?.account_type === "business" && !!storeId;

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.replace("/login");
      const [{ data: prof }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url, account_type").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      setMe(prof || { id: user.id });
      setStoreId(st?.id || null);
    })();
  }, [supabase, router]);

  // A link shared from another app (share_target in the manifest) lands here as title, text and url
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const shared = [...new Set([p.get("title"), p.get("text"), p.get("url")].filter((v): v is string => !!v?.trim()).map((v) => v.trim()))].join("\n");
    if (!shared) return;
    setText((cur) => (cur ? cur : shared.slice(0, MAX_CAPTION)));
    window.history.replaceState(null, "", "/create");
  }, []);

  useEffect(() => {
    const list = files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") }));
    setPreviews(list);
    return () => list.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);
  useEffect(() => {
    const list = variations.map((f) => URL.createObjectURL(f));
    setVariationUrls(list);
    return () => list.forEach((u) => URL.revokeObjectURL(u));
  }, [variations]);
  useEffect(() => { if (active > Math.max(0, files.length - 1)) setActive(Math.max(0, files.length - 1)); }, [files.length, active]);

  useEffect(() => {
    const el = areaRef.current;
    if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }
  }, [text]);

  // A saved draft comes back when you open an empty post page
  useEffect(() => {
    const d = readJson<PostDraft | null>("local", "parrel_post_draft", null);
    if (!d) return;
    if (d.text) setText(String(d.text).slice(0, MAX_CAPTION));
    if (d.location) setLocation(String(d.location));
    setCommentsOff(!!d.commentsOff);
    setHideLikes(!!d.hideLikes);
    setHideShares(!!d.hideShares);
    setRepostsOff(!!d.repostsOff);
    setHideFromProfile(!!d.hideFromProfile);
    showToast("Draft restored");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const saveDraft = () => {
    if (writeJson("local", "parrel_post_draft", { text, location, commentsOff, hideLikes, hideShares, repostsOff, hideFromProfile })) {
      showToast(files.length > 0 ? "Draft saved. Photos and videos are not kept in drafts." : "Draft saved");
      haptics.success();
    } else {
      showToast("Could not save the draft.");
    }
  };

  const openPicker = async () => {
    haptics.tap();
    setSheet("pick");
    if (catalog || !storeId) return;
    const { data } = await supabase.from("products").select("id, title, price, image_urls").eq("store_id", storeId).eq("published", true).order("created_at", { ascending: false }).limit(60);
    setCatalog((data || []).map((p: any) => ({ id: p.id, title: p.title, price: p.price, image: p.image_urls?.[0] || null })));
  };

  const useDraft = () => {
    const price = parseFloat(draft.price);
    if (!draft.title.trim() || !(price > 0) || !draft.category) return setError("Give the product a name, a price and a category.");
    setError("");
    setProduct({ id: "new", title: draft.title.trim(), price: Math.round(price * 100), image: previews.find((p) => !p.video)?.url || null });
    setFresh(true);
    setSheet(null);
  };

  // ---- Mentions: typing @ shows the people whose name matches, tap one to tag them ----
  const mention = useMemo(() => {
    const m = text.slice(0, caret).match(/(^|\s)@([A-Za-z0-9_.]{0,30})$/);
    return m ? { q: m[2], start: caret - m[2].length - 1 } : null;
  }, [text, caret]);
  useEffect(() => {
    if (!mention || !me?.id) { setPeople([]); return; }
    let off = false;
    const t = setTimeout(async () => {
      try {
        let rows: any[] = [];
        if (mention.q) {
          const q = mention.q.replace(/[%_]/g, "");
          const { data } = await supabase.from("profiles").select("id, username, display_name, avatar_url").or(`username.ilike.${q}%,display_name.ilike.${q}%`).neq("id", me.id).limit(8);
          rows = (data || []).sort((a: any, b: any) => Number(b.username?.toLowerCase().startsWith(q.toLowerCase())) - Number(a.username?.toLowerCase().startsWith(q.toLowerCase())));
        } else {
          if (!followIds.current) followIds.current = await getFollowingIds(supabase, me.id);
          if (followIds.current.length) {
            const { data } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", followIds.current.slice(0, 40)).limit(8);
            rows = data || [];
          }
        }
        if (!off) setPeople(rows.slice(0, 6));
      } catch { if (!off) setPeople([]); }
    }, 140);
    return () => { off = true; clearTimeout(t); };
  }, [mention, me?.id, supabase]);

  const pickMention = (u: any) => {
    if (!mention) return;
    const next = (text.slice(0, mention.start) + "@" + u.username + " " + text.slice(caret)).slice(0, MAX_CAPTION);
    const pos = Math.min(next.length, mention.start + u.username.length + 2);
    haptics.select();
    setText(next);
    setPeople([]);
    requestAnimationFrame(() => { const el = areaRef.current; if (el) { el.focus(); el.setSelectionRange(pos, pos); } setCaret(pos); });
  };
  const insertAt = (ch: string) => {
    const el = areaRef.current;
    const pos = el?.selectionStart ?? text.length;
    const before = text.slice(0, pos);
    const pad = before && !/\s$/.test(before) ? " " : "";
    const next = (before + pad + ch + text.slice(pos)).slice(0, MAX_CAPTION);
    const np = Math.min(next.length, before.length + pad.length + 1);
    haptics.tap();
    setText(next);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(np, np); setCaret(np); });
  };

  // ---- Location: remembers the last places you used ----
  useEffect(() => { setRecentLocs(readJson<string[]>("local", "parrel_recent_locations", []).slice(0, 5)); }, []);
  useEffect(() => { if (locSheet) { const t = setTimeout(() => locRef.current?.focus(), 80); return () => clearTimeout(t); } }, [locSheet]);
  const closeLoc = () => {
    const v = location.trim();
    if (v) { const next = [v, ...recentLocs.filter((x) => x !== v)].slice(0, 5); writeJson("local", "parrel_recent_locations", next); setRecentLocs(next); }
    setLocSheet(false);
  };

  const dirty = text.trim().length > 0 || files.length > 0;
  const cancel = async () => {
    if (posting) return;
    if (dirty && !(await confirmAsk({ title: "Discard this post?", body: "Your changes will be lost.", confirmLabel: "Discard", confirmHint: "Your photos, videos and words will be removed", danger: true }))) return;
    router.back();
  };

  const move = (i: number, dir: -1 | 1) => setFiles((f) => { const j = i + dir; if (j < 0 || j >= f.length) return f; const c = [...f]; [c[i], c[j]] = [c[j], c[i]]; haptics.select(); return c; });
  const goTo = (i: number) => { setActive(i); const el = slides.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" }); };
  const addFiles = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (picked.length === 0) return setError("Please choose photos or videos.");
    setError("");
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_POST_FILES));
  };
  const addVariations = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    setVariations((v) => [...v, ...picked].slice(0, MAX_VARIATIONS));
  };

  const share = async () => {
    if (!me?.id || posting || !dirty) return;
    if (fresh && !files.some((f) => f.type.startsWith("image/"))) return setError("Add a photo first. It becomes the picture of your new product.");
    setPosting(true);
    setProgress(0.02);
    setError("");
    try {
      await createPost(supabase, me.id, text, files, fresh && storeId
        ? { newProduct: { storeId, title: draft.title, price: parseFloat(draft.price), category: draft.category, stock: parseInt(draft.stock) || 0, variations }, onProgress: setProgress, extras: { location, comments_off: commentsOff, hide_like_count: hideLikes, hide_share_count: hideShares, reposts_off: repostsOff, hide_from_profile: hideFromProfile } }
        : { productId: product?.id || null, onProgress: setProgress, extras: { location, comments_off: commentsOff, hide_like_count: hideLikes, hide_share_count: hideShares, reposts_off: repostsOff, hide_from_profile: hideFromProfile } });
      try { localStorage.removeItem("parrel_post_draft"); } catch { /* ignore */ }
      window.dispatchEvent(new Event("parrel:post-created"));
      router.replace("/profile");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not share your post. Please try again.");
      setPosting(false);
    }
  };

  const card = "rounded-2xl bg-black/[0.03] dark:bg-[#0A084B]/60";
  const row = "w-full flex items-center gap-3 px-4 min-h-[60px] text-left active:bg-black/5 dark:active:bg-white/5 rounded-2xl";
  const chev = <Ico d={I.right} className="w-5 h-5 text-gray-400 shrink-0" w={2} />;
  const iconBubble = "w-10 h-10 rounded-full bg-black/[0.05] dark:bg-white/10 flex items-center justify-center shrink-0";
  const cur = previews[active];

  return (
    <div className="ui-page flex flex-col md:flex-row min-h-[100dvh]">
      <div className="max-md:hidden contents"><Navbar hideBottom /></div>
      <main className="flex-1 min-w-0 flex md:items-start md:justify-center md:py-10 md:px-6">
        <div className="w-full md:max-w-[640px] lg:max-w-[700px] flex flex-col min-h-[100dvh] md:min-h-[560px] md:bg-[var(--card-bg)] md:backdrop-blur-xl md:rounded-[32px] md:border md:border-[var(--card-edge)] md:shadow-xl">
          {(
            <>
              {/* New post: the preview in the middle, the caption, then the options */}
              <div className="sticky top-0 z-30 grid grid-cols-[1fr_auto_1fr] items-center ui-notchbar ui-header md:rounded-t-[32px]">
                <button onClick={cancel} aria-label="Back" className="justify-self-start ui-btn-ghost w-10 h-10 !p-0"><Ico d={I.left} className="w-5 h-5" w={2.2} /></button>
                <h1 className="text-[16px] font-bold">New post</h1>
                <span />
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-4">
                {/* Who is posting */}
                <div className="px-4 pt-4 flex items-center gap-3">
                  <Avatar url={me?.avatar_url} name={me?.username} size={40} />
                  <div className="min-w-0">
                    <p className="font-bold leading-tight truncate">{me?.display_name || me?.username || "You"}</p>
                    {me?.username && <p className="text-[13px] text-gray-500 leading-tight truncate">@{me.username}</p>}
                  </div>
                </div>

                {/* Caption with the glass toolbar: + media, hashtags, mention */}
                <div className="mx-4 mt-3 ui-card-sm">
                  <textarea
                    ref={areaRef}
                    value={text}
                    onChange={(e) => { setText(e.target.value.slice(0, MAX_CAPTION)); setCaret(e.target.selectionStart); }}
                    onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
                    onKeyUp={(e) => setCaret(e.currentTarget.selectionStart)}
                    onClick={(e) => setCaret(e.currentTarget.selectionStart)}
                    rows={4}
                    placeholder="What is on your mind?"
                    style={{ outline: "none", border: "none", boxShadow: "none" }}
                    className="w-full bg-transparent resize-none text-[17px] leading-snug placeholder:text-gray-400 min-h-[120px] px-4 pt-4"
                  />
                  {mention && people.length > 0 && (
                    <div role="listbox" aria-label="People to mention" data-plain-cursor className="mx-3 mb-2 rounded-2xl glass-pop overflow-hidden max-h-[228px] overflow-y-auto overscroll-contain no-scrollbar anim-pop">
                      {people.map((u) => (
                        <button key={u.id} role="option" aria-selected={false} onPointerDown={(e) => e.preventDefault()} onClick={() => pickMention(u)} className="w-full flex items-center gap-3 px-3 py-2 text-left active:bg-black/5 dark:active:bg-white/10">
                          <Avatar url={u.avatar_url} name={u.username} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold leading-tight truncate">{u.display_name || u.username}</span>
                            <span className="block text-[13px] text-gray-500 leading-tight truncate">@{u.username}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {/* Your photos and videos sit inside the card, above the buttons. Tap one to edit it. */}
                  {previews.length > 0 && (
                    <div className="pb-3">
                      <p className="px-4 mb-2 text-[12.5px] font-bold text-gray-500 tabular-nums">{previews.length} of {MAX_POST_FILES}</p>
                      <div className="flex gap-2.5 overflow-x-auto no-scrollbar px-3 snap-x">
                        {previews.map((p, i) => (
                          <div key={p.url} className="relative shrink-0 snap-start w-[108px] aspect-[3/4] rounded-[18px] overflow-hidden bg-black">
                            <button onClick={() => { haptics.tap(); setEditing(i); }} aria-label={`Edit item ${i + 1}`} className="absolute inset-0 press">
                              {p.video ? <video src={p.url} muted loop playsInline autoPlay className="absolute inset-0 w-full h-full object-cover" /> : <img src={p.url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                            </button>
                            <button onClick={() => { haptics.select(); setFiles((f) => f.filter((_, idx) => idx !== i)); }} aria-label="Remove" className="absolute top-1.5 right-1.5 glass-circle !w-7 !h-7"><Ico d={I.close} className="w-3.5 h-3.5" w={2.6} /></button>
                            {previews.length > 1 && <span className="absolute top-1.5 left-1.5 h-6 min-w-6 px-1.5 rounded-full bg-black/35 backdrop-blur-xl border border-white/25 text-white text-[11px] font-bold flex items-center justify-center pointer-events-none">{i + 1}</span>}
                            <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between pointer-events-none">
                              {i > 0 ? <button onClick={() => move(i, -1)} aria-label="Move earlier" className="pointer-events-auto glass-circle !w-7 !h-7"><Ico d={I.left} className="w-3.5 h-3.5" w={2.4} /></button> : <span className="w-7" />}
                              <span className="h-7 px-2.5 rounded-full bg-black/35 backdrop-blur-xl border border-white/25 text-white text-[11px] font-bold flex items-center gap-1" aria-hidden><Ico d={I.edit} className="w-3 h-3" w={2.2} />Edit</span>
                              {i < previews.length - 1 ? <button onClick={() => move(i, 1)} aria-label="Move later" className="pointer-events-auto glass-circle !w-7 !h-7"><Ico d={I.right} className="w-3.5 h-3.5" w={2.4} /></button> : <span className="w-7" />}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 px-3 pb-3 flex-nowrap">
                    <button onClick={() => { if (files.length >= MAX_POST_FILES) return setError(`You can add up to ${MAX_POST_FILES} photos and videos.`); haptics.tap(); setPlusMenu(true); }} aria-label="Add photos or videos" className="ui-btn-ghost w-9 h-9 !p-0 !rounded-full shrink-0 aspect-square press"><Ico d={I.plus} className="w-5 h-5" w={2.4} /></button>
                    <button onClick={() => insertAt("#")} className="ui-btn-ghost h-9 pl-2.5 pr-3 text-[13.5px] font-bold press whitespace-nowrap shrink-0 !gap-1"><span className="text-[16px] leading-none">#</span>Hashtags</button>
                    <button onClick={() => insertAt("@")} className="ui-btn-ghost h-9 pl-2.5 pr-3 text-[13.5px] font-bold press whitespace-nowrap shrink-0 !gap-1"><span className="text-[15px] leading-none">@</span>Mention</button>
                    <CharMeter used={text.length} max={MAX_CAPTION} />
                  </div>
                </div>

                {/* Options, like Instagram's list: icon, label, arrow */}
                <div className="mx-4 mt-4 ui-card-sm overflow-hidden divide-y divide-[var(--card-edge)]">
                  {business && (
                    <button onClick={openPicker} className="w-full flex items-center gap-4 px-4 min-h-[58px] text-left active:bg-black/5 dark:active:bg-white/5">
                      <Ico d={I.store} className="w-6 h-6 shrink-0" w={1.7} /><span className="flex-1 text-[16.5px] font-semibold">Attach a product</span>{product ? <span className="text-[14px] text-gray-500 truncate max-w-[40%]">{product.title}</span> : null}{chev}
                    </button>
                  )}
                  {business && product && (
                    <div className="mx-4 mb-2 flex items-center gap-3 rounded-2xl bg-black/[0.04] dark:bg-[#0A084B] p-2.5">
                      <span className="w-11 h-11 rounded-xl overflow-hidden bg-gray-100 dark:bg-white/10 shrink-0">{product.image && <img src={product.image} alt="" className="w-full h-full object-cover" />}</span>
                      <span className="flex-1 min-w-0"><span className="block font-bold truncate">{product.title}</span><span className="block text-[13px] text-gray-500">{formatPrice(product.price)}{fresh ? ", new product" : ""}</span></span>
                      <button onClick={() => { haptics.select(); setProduct(null); setFresh(false); }} aria-label="Remove product" className="w-8 h-8 rounded-full bg-black/10 dark:bg-white/10 flex items-center justify-center press"><Ico d={I.close} className="w-4 h-4" w={2.6} /></button>
                    </div>
                  )}
                  <button onClick={() => { haptics.tap(); setLocSheet(true); }} className="w-full flex items-center gap-4 px-4 min-h-[58px] text-left active:bg-black/5 dark:active:bg-white/5">
                    <Ico d="M12 21s-7-5.6-7-11a7 7 0 1114 0c0 5.4-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" className="w-6 h-6 shrink-0" w={1.7} /><span className="flex-1 text-[16.5px] font-semibold">Add location</span>{location ? <span className="text-[14px] text-gray-500 truncate max-w-[40%]">{location}</span> : null}{chev}
                  </button>
                  <button onClick={() => { haptics.tap(); setMoreOpen((v) => !v); }} aria-expanded={moreOpen} className="w-full flex items-center gap-4 px-4 min-h-[58px] text-left active:bg-black/5 dark:active:bg-white/5">
                    <Ico d="M5 12h.01M12 12h.01M19 12h.01" className="w-6 h-6 shrink-0" w={3} /><span className="flex-1 text-[16.5px] font-semibold">More options</span>
                    <svg className={`w-5 h-5 text-gray-400 shrink-0 transition-transform duration-300 ${moreOpen ? "rotate-90" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={I.right} /></svg>
                  </button>
                  {/* Drops down right here: no page of its own */}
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
                {error && <p className="mt-3 px-4 text-sm text-red-500">{error}</p>}
              </div>

              {/* Bottom: Save draft and Share */}
              <div className="shrink-0 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)_+_0.85rem)] flex gap-3 ui-header !border-b-0 md:rounded-b-[32px]">
                <button onClick={saveDraft} disabled={posting || !dirty} className="ui-btn-ghost flex-1 h-12 text-[16px] font-bold disabled:opacity-45">Save draft</button>
                <button onClick={share} disabled={posting || !dirty} className="ui-btn relative flex-1 h-12 text-[16px] font-extrabold disabled:opacity-45 overflow-hidden">
                  {posting && <span aria-hidden className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />}
                  <span className="relative">{posting ? `Sharing ${Math.round(progress * 100)}%` : "Share"}</span>
                </button>
              </div>
            </>
          )}

          {locSheet && (
            <div className="vv-overlay z-[400] flex items-center justify-center px-4" onClick={closeLoc} role="dialog" aria-modal="true" aria-label="Add location">
              <div className="absolute inset-0 scrim anim-fade" />
              {/* In the middle of what is visible: it follows the keyboard, so the keyboard never covers it */}
              <div onClick={(e) => e.stopPropagation()} data-plain-cursor className="relative w-full max-w-[420px] glass-pop rounded-[28px] p-4 anim-pop">
                <p className="text-center font-bold mb-3">Add location</p>
                <div className="relative">
                  <Ico d="M12 21s-7-5.6-7-11a7 7 0 1114 0c0 5.4-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" w={1.8} />
                  <input
                    ref={locRef}
                    value={location}
                    onChange={(e) => setLocation(e.target.value.slice(0, 80))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); closeLoc(); } }}
                    enterKeyHint="done"
                    autoComplete="off"
                    autoCapitalize="words"
                    placeholder="Where was this?"
                    style={{ outline: "none", boxShadow: "none" }}
                    className="w-full h-12 pl-11 pr-11 rounded-2xl bg-black/[0.06] dark:bg-white/10 text-[16px]"
                  />
                  {location && <button onClick={() => { setLocation(""); locRef.current?.focus(); }} aria-label="Clear location" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-gray-500 active:bg-black/10"><Ico d={I.close} className="w-4 h-4" w={2.4} /></button>}
                </div>
                {recentLocs.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {recentLocs.map((r) => <button key={r} onClick={() => { haptics.select(); setLocation(r); }} className="ui-btn-ghost h-9 px-3.5 text-[14px] font-semibold press max-w-full truncate">{r}</button>)}
                  </div>
                )}
                <button onClick={closeLoc} className="mt-4 w-full h-11 rounded-2xl bg-[var(--accent)] text-white font-extrabold press">Done</button>
              </div>
            </div>
          )}
          {plusMenu && (
            <ChoiceSheet
              title="Add to your post"
              message={`Up to ${MAX_POST_FILES} photos and videos`}
              choices={[
                { label: "Take photo", hint: "Open the camera", onClick: () => { document.getElementById("cam-input")?.click(); } },
                { label: "Upload photo", hint: "Choose from your photos and videos", onClick: () => { fileRef.current?.click(); } },
              ]}
              onClose={() => setPlusMenu(false)}
            />
          )}
          <input id="cam-input" type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
        </div>
      </main>

      {sheet === "pick" && (
        <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" data-popover="composer-sheet" onClick={() => setSheet(null)}>
          <div className="absolute inset-0 scrim anim-fade" />
          <div onClick={(e) => e.stopPropagation()} className="relative w-full md:max-w-[440px] max-h-[78dvh] overflow-y-auto overscroll-contain no-scrollbar glass-pop rounded-[28px] p-4 anim-sheet-calm md:anim-pop">
            {sheet === "pick" ? (
              <>
                <p className="text-center font-bold mb-3">Attach a product</p>
                <button onClick={() => { haptics.tap(); setSheet("new"); }} className="w-full flex items-center gap-3 py-2 mb-1 text-left active:opacity-60">
                  <span className="w-12 h-12 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0"><Ico d={I.tag} className="w-6 h-6" /></span>
                  <span className="flex-1 font-semibold text-[var(--accent)]">Create a new product</span>
                </button>
                {catalog === null ? <p className="text-center text-sm text-gray-500 py-6">Loading...</p> : catalog.length === 0 ? <p className="text-center text-sm text-gray-500 py-6">No products in your store yet.</p> : catalog.map((p) => (
                  <button key={p.id} onClick={() => { setProduct(p); setFresh(false); setSheet(null); }} className="w-full flex items-center gap-3 py-2 text-left active:opacity-60">
                    <span className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 dark:bg-white/10 shrink-0">{p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{p.title}</span><span className="block text-sm text-gray-500">{formatPrice(p.price)}</span></span>
                  </button>
                ))}
              </>
            ) : null}
          </div>
        </div>
      )}
      {/* New product: its own page, like the product details screen (photos, title, price) */}
      {sheet === "new" && (
        <div className="fixed inset-0 z-[400] bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col anim-fade" role="dialog" aria-modal="true" aria-label="Product details">
          <div className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-center ui-notchbar ui-header">
            <button onClick={() => setSheet(null)} className="justify-self-start h-10 text-[17px] font-semibold text-[var(--accent)] active:opacity-50">Cancel</button>
            <p className="text-[17px] font-extrabold">Product details</p>
            <button onClick={useDraft} disabled={!draft.title.trim() || !draft.price.trim()} className="justify-self-end h-10 text-[17px] font-extrabold text-[var(--accent)] disabled:opacity-35 active:opacity-50">Done</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-6 pb-10 max-w-xl w-full mx-auto">
            <h2 className="text-center text-[26px] font-extrabold tracking-tight">Get orders from posts</h2>
            <p className="text-center text-[15px] text-gray-500 mt-2">This adds a button to your post that lets customers place orders.</p>

            <p className="mt-8 text-[17px] font-extrabold">Photos</p>
            <div className="mt-3 flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {variationUrls.map((u, i) => (
                <div key={u} className="relative shrink-0 w-24 h-24 rounded-2xl overflow-hidden">
                  <img src={u} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setVariations((v) => v.filter((_, idx) => idx !== i))} aria-label="Remove photo" className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center"><Ico d={I.close} className="w-3.5 h-3.5" w={3} /></button>
                </div>
              ))}
              {variations.length < MAX_VARIATIONS && <button onClick={() => varRef.current?.click()} aria-label="Add photos" className="shrink-0 w-24 h-24 rounded-2xl border border-gray-400/60 flex items-center justify-center active:opacity-60"><Ico d={I.plus} className="w-9 h-9" w={1.4} /></button>}
            </div>
            <p className="mt-2 text-[14px] text-gray-500">Add photos – {variations.length}/{MAX_VARIATIONS}</p>

            <p className="mt-8 text-[17px] font-extrabold">Title</p>
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Add a title for your product" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" />

            <p className="mt-8 text-[17px] font-extrabold">Price</p>
            <input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} inputMode="decimal" placeholder="₦0.00" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" />

            <div className="grid grid-cols-2 gap-5 mt-8">
              <div><p className="text-[17px] font-extrabold">In stock</p><input value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} inputMode="numeric" placeholder="1" style={{ outline: "none", boxShadow: "none" }} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none" /></div>
              <div><p className="text-[17px] font-extrabold">Category</p>
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="mt-2 w-full h-12 bg-transparent text-[18px] border-0 border-b border-gray-500/40 rounded-none">
                  <option value="">Choose</option>
                  {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
            </div>
            <p className="mt-6 text-[13px] text-gray-500">The first photo of your post is the product picture. Names, prices and stock for each photo can be set later in your store dashboard.</p>
            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
          </div>
        </div>
      )}
      {editing !== null && files[editing] && (files[editing].type.startsWith("video/")
        ? <VideoEditor file={files[editing]} fileName={files[editing].name} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />
        : <PostMediaEditor file={files[editing]} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />)}
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={varRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addVariations(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

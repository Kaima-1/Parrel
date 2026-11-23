"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { confirmAsk } from "@/lib/confirm";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { createPost, MAX_CAPTION, MAX_POST_FILES } from "@/lib/posts";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";
import { haptics } from "@/lib/haptics";

const EMOJIS = ["😀", "😂", "😍", "🥰", "😎", "🔥", "🎉", "👏", "🙏", "❤️", "💯", "✨"];

// One composer for everything: write, add photos or videos, or both.
export default function CreatePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; video: boolean }[]>([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const move = (i: number, dir: -1 | 1) => setFiles((f) => { const j = i + dir; if (j < 0 || j >= f.length) return f; const c = [...f]; [c[i], c[j]] = [c[j], c[i]]; haptics.select(); return c; });
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.replace("/login");
      const { data } = await supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", user.id).maybeSingle();
      setMe(data || { id: user.id });
    })();
  }, [supabase, router]);

  useEffect(() => {
    const list = files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") }));
    setPreviews(list);
    return () => list.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);

  // The text box grows with what is typed
  useEffect(() => {
    const el = areaRef.current;
    if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }
  }, [text]);

  const dirty = text.trim().length > 0 || files.length > 0;
  const cancel = async () => {
    if (posting) return;
    if (dirty && !(await confirmAsk({ title: "Discard this post?", body: "Your changes will be lost.", confirmLabel: "Discard", danger: true }))) return;
    router.back();
  };

  const addFiles = (list: FileList) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (picked.length === 0) return setError("Please choose photos or videos.");
    setError("");
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_POST_FILES));
  };

  const share = async () => {
    if (!me?.id || posting || !dirty) return;
    setPosting(true);
    setError("");
    try {
      await createPost(supabase, me.id, text, files);
      window.dispatchEvent(new Event("parrel:post-created"));
      router.replace("/profile");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not share your post. Please try again.");
      setPosting(false);
    }
  };

  const left = MAX_CAPTION - text.length;

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] bg-white md:bg-gray-100 dark:bg-black">
      <div className="max-md:hidden contents"><Navbar /></div>
      <main className="flex-1 min-w-0 flex md:items-start md:justify-center md:py-10 md:px-6">
        <div className="w-full md:max-w-[680px] flex flex-col min-h-[100dvh] md:min-h-[520px] bg-white dark:bg-black md:dark:bg-[#0B0B33] md:rounded-3xl md:border border-gray-200 dark:border-gray-800 md:shadow-sm">
          {/* Top bar */}
          <div className="sticky top-0 z-20 flex items-center justify-between px-4 h-14 pt-[env(safe-area-inset-top,0px)] box-content glass md:rounded-t-2xl">
            <button onClick={cancel} className="text-[16px] font-semibold text-gray-700 dark:text-gray-200 -ml-1 px-1 py-2">Cancel</button>
            <button onClick={share} disabled={posting || !dirty} className="h-9 px-6 rounded-full bg-blue-500 text-white text-[15px] font-bold disabled:opacity-40 press">{posting ? "Posting..." : "Post"}</button>
          </div>

          {/* Writing area */}
          <div className="flex gap-3 px-4 md:px-6 pt-3 md:pt-5 flex-1">
            <Avatar url={me?.avatar_url} name={me?.username} size={44} />
            <div className="flex-1 min-w-0">
              <textarea
                ref={areaRef}
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))}
                rows={3}
                placeholder="What's on your mind?"
                style={{ outline: "none", border: "none", boxShadow: "none" }}
                className="w-full bg-transparent resize-none text-[20px] md:text-[22px] leading-snug font-medium placeholder:text-gray-400 pt-2 min-h-[120px] md:min-h-[180px]"
              />

              {previews.length > 0 && (
                <div className={`mt-3 grid gap-2 ${previews.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                  {previews.map((p, i) => (
                    <div key={p.url} className={`relative overflow-hidden rounded-2xl bg-black/5 dark:bg-white/5 ${previews.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}>
                      {p.video ? <video src={p.url} muted playsInline className="absolute inset-0 w-full h-full object-cover" /> : <img src={p.url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                      <button onClick={() => setFiles((f) => f.filter((_, idx) => idx !== i))} aria-label="Remove" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center press">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                      <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                        <div className="flex gap-1.5">
                          {i > 0 && <button onClick={() => move(i, -1)} aria-label="Move earlier" className="w-8 h-8 rounded-full glass text-white flex items-center justify-center press" style={{ background: "rgba(1,0,35,.6)" }}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg></button>}
                          {i < previews.length - 1 && <button onClick={() => move(i, 1)} aria-label="Move later" className="w-8 h-8 rounded-full glass text-white flex items-center justify-center press" style={{ background: "rgba(1,0,35,.6)" }}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>}
                        </div>
                        {!p.video && <button onClick={() => { haptics.tap(); setEditing(i); }} className="h-8 px-3.5 rounded-full glass text-white text-xs font-bold flex items-center gap-1.5 press" style={{ background: "rgba(1,0,35,.6)" }}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" /></svg>Edit</button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
            </div>
          </div>

          {/* Tools */}
          <div className="sticky bottom-0 bg-white/95 dark:bg-black/95 md:dark:bg-[#0B0B33]/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:rounded-b-2xl">
            {showEmoji && (
              <div className="flex flex-wrap gap-1 pb-2">
                {EMOJIS.map((e) => <button key={e} onClick={() => setText((t) => (t + e).slice(0, MAX_CAPTION))} className="text-2xl w-10 h-10 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">{e}</button>)}
              </div>
            )}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-blue-500">
                <button onClick={() => fileRef.current?.click()} disabled={files.length >= MAX_POST_FILES} aria-label="Add photos or videos" className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-blue-500/10 disabled:opacity-40">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </button>
                <button onClick={() => setShowEmoji((v) => !v)} aria-label="Emoji" className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-blue-500/10">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </button>
              </div>
              <span className={`text-sm font-semibold ${left < 20 ? "text-red-500" : "text-gray-400"}`}>{files.length > 0 ? `${files.length}/${MAX_POST_FILES} media · ` : ""}{left}</span>
            </div>
          </div>
        </div>
      </main>
      {editing !== null && files[editing] && <PostMediaEditor file={files[editing]} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />}
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

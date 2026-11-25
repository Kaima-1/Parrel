"use client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { createPost, MAX_CAPTION, MAX_POST_FILES } from "@/lib/posts";
import VideoEditor from "@/features/media/VideoEditor";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";

export type CreateMode = "post" | "thread";

interface Props {
  mode?: CreateMode;
  onClose: () => void;
  onCreated: () => void;
}

const EMOJIS = ["😀", "😂", "😍", "🥰", "😎", "🔥", "🎉", "👏", "🙏", "❤️", "💯", "✨"];

// "Create new post" popup: pick or drop media, then write a caption and share
export default function CreatePostModal({ mode = "post", onClose, onCreated }: Props) {
  const supabase = createClient();
  const isThread = mode === "thread";
  const [step, setStep] = useState<"select" | "compose">(isThread ? "compose" : "select");
  const [files, setFiles] = useState<File[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [caption, setCaption] = useState("");
  const [dragging, setDragging] = useState(false);
  const [index, setIndex] = useState(0);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [me, setMe] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [previews, setPreviews] = useState<{ url: string; video: boolean }[]>([]);
  useEffect(() => {
    const list = files.map((f) => ({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") }));
    setPreviews(list);
    return () => list.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const { data } = await supabase.from("profiles").select("id, username, avatar_url").eq("id", user.id).maybeSingle();
      setMe(data);
    })();
  }, [supabase]);

  const dirty = files.length > 0 || caption.trim().length > 0;
  const close = async () => {
    if (posting) return;
    if (dirty && !(await confirmAsk({ title: "Discard this post?", body: "Your changes will be lost.", confirmLabel: "Discard", danger: true }))) return;
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, posting]);

  const addFiles = (list: FileList | File[]) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (picked.length === 0) return setError("Please choose photos or videos.");
    setError("");
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_POST_FILES));
    setStep("compose");
  };

  const removeCurrent = () => {
    const next = files.filter((_, i) => i !== index);
    setFiles(next);
    setIndex((i) => Math.max(0, Math.min(i, next.length - 1)));
    if (next.length === 0 && !isThread) setStep("select");
  };

  const share = async () => {
    if (!me || posting) return;
    if (!caption.trim() && files.length === 0) return setError("Add a photo, a video or some text first.");
    setPosting(true);
    setError("");
    try {
      await createPost(supabase, me.id, caption, files);
      onCreated();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not share your post. Please try again.");
      setPosting(false);
    }
  };

  const hasMedia = files.length > 0;
  const editor = editing !== null && files[editing]
    ? (files[editing].type.startsWith("video/")
      ? <VideoEditor file={files[editing]} fileName={files[editing].name} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />
      : <PostMediaEditor file={files[editing]} onCancel={() => setEditing(null)} onDone={(f) => { setFiles((all) => all.map((x, i) => (i === editing ? f : x))); setEditing(null); }} />)
    : null;
  const input = <><input ref={inputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />{editor}</>;

  return (
    <div className="fixed inset-0 z-[160] bg-black/70 flex items-center justify-center md:p-6 anim-fade" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <button onClick={close} aria-label="Close" className="hidden md:block absolute top-4 right-5 text-white/90 hover:text-white p-2">
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>

      <div className={`bg-white dark:bg-[#191947] w-full h-full md:h-auto md:rounded-2xl overflow-hidden flex flex-col anim-pop ${step === "compose" && hasMedia ? "md:w-[860px]" : "md:w-[560px]"} ${step === "select" ? "md:h-[600px]" : "md:max-h-[88vh]"}`}>
        {/* Header */}
        <div className="h-12 shrink-0 flex items-center justify-between px-4 border-b border-gray-200 dark:border-gray-700">
          {step === "compose" && !isThread ? (
            <button onClick={async () => { if (hasMedia && !(await confirmAsk({ title: "Go back?", body: "Your selected media will be removed.", confirmLabel: "Go back", danger: true }))) return; setFiles([]); setIndex(0); setStep("select"); }} aria-label="Back" className="p-1 -ml-1">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
          ) : (
            <button onClick={close} aria-label="Close" className="md:invisible p-1 -ml-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
          )}
          <h2 className="font-bold text-[15px]">{step === "select" ? "Create new post" : isThread ? "New thread" : "New post"}</h2>
          {step === "compose" ? (
            <button onClick={share} disabled={posting || (!caption.trim() && !hasMedia)} className="text-blue-500 font-bold text-sm disabled:opacity-40 hover:text-blue-600">{posting ? "Sharing..." : "Share"}</button>
          ) : <span className="w-10" />}
        </div>

        {/* Select media */}
        {step === "select" && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
            className={`flex-1 flex flex-col items-center justify-center gap-5 p-8 text-center transition-colors ${dragging ? "bg-blue-50 dark:bg-blue-950/30" : ""}`}
          >
            <svg className="w-24 h-24 text-gray-800 dark:text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 96 96"><rect x="10" y="14" width="46" height="46" rx="6" strokeWidth="3" /><circle cx="24" cy="28" r="4" strokeWidth="3" /><path d="M10 52l14-14 12 12 8-8 12 12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><rect x="40" y="36" width="46" height="46" rx="6" strokeWidth="3" fill="none" /><path d="M58 51v16l13-8z" strokeWidth="3" strokeLinejoin="round" /></svg>
            <p className="text-xl">{dragging ? "Drop to add" : "Drag photos and videos here"}</p>
            <button onClick={() => inputRef.current?.click()} className="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-semibold text-sm transition-colors">Select from device</button>
            <button onClick={() => setStep("compose")} className="text-sm font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white">or write a text post</button>
            {error && <p className="text-sm text-red-500">{error}</p>}
            {input}
          </div>
        )}

        {/* Compose */}
        {step === "compose" && (
          <div className={`flex-1 min-h-0 flex flex-col ${hasMedia ? "md:flex-row" : ""}`}>
            {hasMedia && (
              <div className="relative bg-black md:w-[500px] md:h-[500px] aspect-square md:aspect-auto shrink-0 flex items-center justify-center group">
                {previews[index]?.video ? <video key={index} src={previews[index].url} controls playsInline className="max-w-full max-h-full" /> : <img src={previews[index]?.url} alt="" className="w-full h-full object-contain" />}
                {files.length > 1 && index > 0 && <button onClick={() => setIndex(index - 1)} aria-label="Previous" className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg></button>}
                {files.length > 1 && index < files.length - 1 && <button onClick={() => setIndex(index + 1)} aria-label="Next" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg></button>}
                <button onClick={removeCurrent} aria-label="Remove this media" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg></button>
                {files[index] && <button onClick={() => setEditing(index)} aria-label={previews[index]?.video ? "Edit video" : "Edit photo"} className="absolute bottom-2 left-2 h-9 px-3.5 rounded-full glass text-white text-xs font-bold flex items-center gap-1.5 press" style={{ background: "rgba(10, 8, 75,.6)" }}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" /></svg>Edit</button>}
                {files.length < MAX_POST_FILES && <button onClick={() => inputRef.current?.click()} aria-label="Add more media" className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg></button>}
                {files.length > 1 && <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">{files.map((_, i) => <span key={i} className={`w-1.5 h-1.5 rounded-full ${i === index ? "bg-white" : "bg-white/50"}`} />)}</div>}
                {input}
              </div>
            )}

            <div className={`flex-1 min-h-0 flex flex-col ${hasMedia ? "md:w-[340px] md:border-l border-gray-200 dark:border-gray-700" : ""}`}>
              <div className="flex items-center gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
                <Avatar url={me?.avatar_url} name={me?.username} size={32} />
                <span className="font-semibold text-sm">{me?.username || "..."}</span>
              </div>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, MAX_CAPTION))}
                placeholder={isThread ? "Start a thread..." : hasMedia ? "Write a caption..." : "What's on your mind?"}
                className={`flex-1 w-full bg-transparent px-4 py-3 text-[15px] resize-none outline-none placeholder-gray-500 ${hasMedia ? "min-h-[120px]" : "min-h-[200px]"}`}
                autoFocus={!hasMedia}
              />
              <div className="px-4 pb-3 flex items-center justify-between text-gray-500">
                <button onClick={() => setShowEmoji((v) => !v)} aria-label="Emoji" className="text-xl leading-none hover:text-gray-900 dark:hover:text-white">☺</button>
                <span className="text-xs">{caption.length.toLocaleString()}/{MAX_CAPTION.toLocaleString()}</span>
              </div>
              {showEmoji && <div className="mx-4 mb-3 grid grid-cols-6 gap-1 p-2 rounded-xl bg-gray-100 dark:bg-[#333] anim-pop">{EMOJIS.map((e) => <button key={e} onClick={() => setCaption((c) => (c + e).slice(0, MAX_CAPTION))} className="text-xl py-1 rounded-lg hover:bg-white dark:hover:bg-[#444]">{e}</button>)}</div>}
              <p className="px-4 pb-3 text-xs text-gray-500">Tip: type @username to tag a friend. They will be notified.</p>
              {error && <p className="px-4 pb-3 text-sm text-red-500">{error}</p>}
              {!hasMedia && !isThread && (
                <div className="px-4 pb-4"><button onClick={() => inputRef.current?.click()} className="text-sm font-semibold text-blue-500 hover:text-blue-600">Add photos or videos</button>{input}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

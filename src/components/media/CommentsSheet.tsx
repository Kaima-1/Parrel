"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import { notify } from "@/lib/social";
import { haptics } from "@/lib/haptics";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { useSheetDrag } from "@/components/ui/BottomSheet";
import { first } from "@/lib/first";
import type { CommentLike, CommentRow, ProfileSummary } from "@/types/entities";

interface Props {
  /** The author turned comments off */
  disabled?: boolean;
  postId: string;
  ownerId?: string;
  me: string | null;
  onClose: () => void;
  onCount: (n: number) => void;
  onNeedLogin: () => void;
}

/** Comments for the full screen viewer: read, reply, like, write. Slides up over the media. */
export default function CommentsSheet({ disabled = false, postId, ownerId, me, onClose, onCount, onNeedLogin }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  useSheetDrag(sheet, back, onClose, true);

  const load = useCallback(async () => {
    const { data } = await supabase.from("comments").select("*, profiles ( id, username, display_name, avatar_url )").eq("post_id", postId).order("created_at", { ascending: true });
    const list = data || [];
    const ids = list.map((c: any) => c.id);
    const { data: likes } = ids.length ? await supabase.from("comment_likes").select("*").in("comment_id", ids) : { data: [] as any[] };
    setRows(list.map((c: any) => ({ ...c, profiles: first<ProfileSummary>(c.profiles) ?? null, likes: (likes || []).filter((l: any) => l.comment_id === c.id) as CommentLike[] })));
    onCount(list.length);
    setLoading(false);
  }, [supabase, postId, onCount]);

  useEffect(() => { load(); }, [load]);

  const top = rows.filter((c) => !c.parent_id);
  const repliesOf = (id: string) => {
    const out: CommentRow[] = [];
    const walk = (pid: string) => rows.filter((c) => c.parent_id === pid).forEach((c) => { out.push(c); walk(c.id); });
    walk(id);
    return out;
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    if (!me) return onNeedLogin();
    setBusy(true);
    const { error } = await supabase.from("comments").insert({ post_id: postId, user_id: me, content: value, parent_id: replyTo?.id ?? null });
    setBusy(false);
    if (error) return;
    haptics.success();
    if (ownerId) await notify(supabase, ownerId, me, "comment", postId);
    setText("");
    setReplyTo(null);
    load();
  };

  const like = async (c: CommentRow) => {
    if (!me) return onNeedLogin();
    haptics.like();
    const liked = c.likes?.some((l: any) => l.user_id === me);
    setRows((prev) => prev.map((x) => x.id !== c.id ? x : { ...x, likes: liked ? x.likes.filter((l: any) => l.user_id !== me) : [...(x.likes || []), { comment_id: c.id, user_id: me }] }));
    if (liked) await supabase.from("comment_likes").delete().eq("comment_id", c.id).eq("user_id", me);
    else await supabase.from("comment_likes").insert({ comment_id: c.id, user_id: me });
  };

  const row = (c: CommentRow, isReply = false) => {
    const liked = c.likes?.some((l: any) => l.user_id === me);
    return (
      <div key={c.id} className={`flex items-start gap-3 ${isReply ? "mt-3" : "mt-4"}`}>
        <Avatar url={c.profiles?.avatar_url} name={c.profiles?.username} size={isReply ? 26 : 32} userId={c.profiles?.id} username={c.profiles?.username} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Link href={`/user/${c.profiles?.username}`} onClick={onClose} className="font-bold text-[13px] truncate">{c.profiles?.username}</Link>
            <span className="text-xs text-gray-500 shrink-0">{timeAgo(c.created_at)}</span>
          </div>
          <p className="text-[14px] leading-snug break-words mt-0.5">{c.content}</p>
          <button onClick={() => { setReplyTo(c); }} className="mt-1 text-xs font-semibold text-gray-500 press">Reply</button>
        </div>
        <button onClick={() => like(c)} aria-label={liked ? "Unlike comment" : "Like comment"} className="flex flex-col items-center pt-1 w-8 press">
          <svg className={`w-[18px] h-[18px] ${liked ? "text-red-500" : "text-gray-500"}`} fill={liked ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
          {c.likes?.length > 0 && <span className="text-[10px] text-gray-500 font-semibold">{c.likes.length}</span>}
        </button>
      </div>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[400] flex items-end md:items-center md:justify-end md:p-6">
      <div ref={back} onClick={onClose} className="absolute inset-0 scrim-plain anim-fade" />
      <div ref={sheet} className="relative w-full md:w-[400px] h-[56dvh] md:h-[min(520px,80dvh)] tray-surface rounded-t-[28px] md:rounded-[28px] border border-[var(--glass-line)] shadow-2xl flex flex-col overflow-hidden anim-tray text-[var(--app-text)]">
        <div data-sheet-handle className="md:hidden shrink-0 h-7 flex items-center justify-center touch-none" aria-hidden><span className="w-10 h-1.5 rounded-full bg-current opacity-25" /></div>
        <div className="shrink-0 px-4 pb-2.5 md:pt-4 flex items-center justify-between border-b border-[var(--glass-line)]">
          <h2 className="font-extrabold text-[15px]">Comments{rows.length ? ` (${rows.length})` : ""}</h2>
          <button onClick={onClose} aria-label="Close comments" className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 press"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div data-sheet-scroll className="flex-1 overflow-y-auto overscroll-contain no-scrollbar px-4 pb-4">
          {loading ? <div className="py-4"><ListRowsSkeleton rows={5} /></div> : top.length === 0 ? <div className="py-14 text-center"><p className="font-bold">No comments yet</p><p className="text-sm text-gray-500 mt-1">Start the conversation.</p></div> : top.map((c) => (
            <div key={c.id}>
              {row(c)}
              {repliesOf(c.id).length > 0 && <div className="ml-4 pl-3 border-l-2 border-[var(--glass-line)]">{repliesOf(c.id).map((r) => row(r, true))}</div>}
            </div>
          ))}
        </div>
        {disabled ? <p className="shrink-0 text-center text-sm text-gray-500 px-3 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] border-t border-[var(--glass-line)]">Comments are turned off for this post.</p> : (
        <form onSubmit={send} className="shrink-0 border-t border-[var(--glass-line)] px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
          {replyTo && <div className="flex items-center justify-between px-2 pb-1.5 text-xs text-gray-500"><span className="truncate">Replying to @{replyTo.profiles?.username}</span><button type="button" onClick={() => setReplyTo(null)} className="font-semibold press">Cancel</button></div>}
          <div className="flex items-center gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={me ? "Add a comment..." : "Log in to comment"} className="flex-1 min-w-0 h-11 px-4 rounded-full bg-black/5 dark:bg-white/10 text-[16px] outline-none" />
            <button type="submit" disabled={!text.trim() || busy} className="h-11 px-5 rounded-full bg-blue-500 text-white text-sm font-bold disabled:opacity-40 press">Post</button>
          </div>
        </form>
        )}
      </div>
    </div>,
    document.body
  );
}

import BottomSheet from "@/components/ui/BottomSheet";
import { getAuthUser } from "@/lib/auth";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { getFollowingIds, getOrCreateConversation, isVideoUrl } from "@/lib/social";
import { haptics } from "@/lib/haptics";
import { canShareNative, shareNative } from "@/lib/share";
import type { ProfileSummary } from "@/types/entities";
import type { Attachment, ViewMode } from "@/features/chat/media/types";

export interface ShareModalProps {
  path?: string;
  text?: string;
  title?: string;
  onClose: () => void;
  z?: number;
  /** A small card at the top showing what is being shared */
  preview?: { image?: string | null; title?: string; subtitle?: string };
  /** Bubble shape parameters for forwarded media */
  bubbleWidth?: number;
  bubbleHeight?: number;
  /** Attachments to forward (images/videos) with original dimensions */
  attachments?: Attachment[];
  /** View mode for secret messages */
  viewMode?: ViewMode;
  /** Timer seconds for expiring messages */
  timerSeconds?: number | null;
}

const NOTE_MAX = 280;

export default function ShareModal({ path = "", text, title = "Share", onClose, z = 300, preview, bubbleWidth, bubbleHeight, attachments, viewMode = "keep", timerSeconds = null }: ShareModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [me, setMe] = useState<string | null>(null);
  const [people, setPeople] = useState<ProfileSummary[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [sending, setSending] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [full, setFull] = useState(false);
  const url = text ?? (typeof window !== "undefined" ? `${window.location.origin}${path}` : path);

  // A note only goes with a link, never with forwarded chat text
  const allowNote = text === undefined;
  // For forwarded messages: original content + optional note; for links: url + optional note
  const forwardBody = attachments
    ? (text || "") + (note.trim() ? `\n${note.trim()}` : "")
    : allowNote && note.trim()
    ? `${url}\n${note.trim()}`
    : url;
  const body = forwardBody;

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      setMe(user.id);
      const [{ data }, ids] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url").neq("id", user.id).order("username").limit(100),
        getFollowingIds(supabase, user.id),
      ]);
      setPeople(data || []);
      setFollowing(ids);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const send = async (person: ProfileSummary) => {
    if (!me || sent.includes(person.id) || sending) return;
    setSending(person.id);
    haptics.select();
    try {
      const convId = await getOrCreateConversation(supabase, me, person.id);
      const insertData: any = { conversation_id: convId, sender_id: me, content: body };
      if (attachments?.length) {
        insertData.attachments = attachments;
        insertData.view_mode = viewMode;
        insertData.timer_seconds = timerSeconds;
      }
      const { error } = await supabase.from("messages").insert(insertData);
      if (error) throw error;
      await supabase.from("chat_settings").update({ is_deleted: false }).eq("user_id", person.id).eq("other_user_id", me);
      setSent((s) => [...s, person.id]);
      haptics.success();
    } catch (err) {
      console.error(err);
      setToast("Could not send. Please try again.");
    } finally {
      setSending(null);
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setToast("Link copied"); haptics.success(); } catch { setToast("Could not copy link."); }
  };

  const native = async () => {
    await shareNative({ url: body, text: allowNote ? note.trim() || undefined : undefined });
  };

  const q = query.trim().toLowerCase();
  const list = people
    .filter((p) => !q || p.username?.toLowerCase().includes(q) || p.display_name?.toLowerCase().includes(q))
    .sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)));

  const canNative = canShareNative();
  const target = "flex flex-col items-center gap-1.5 w-[72px] shrink-0 press";
  const bubble = "w-[52px] h-[52px] rounded-full flex items-center justify-center";

  const expandProps = { expanded: full, onExpand: () => { haptics.tap(); setFull(true); }, onCollapse: () => { haptics.tap(); setFull(false); } };

  return (
    <BottomSheet onClose={onClose} z={z} expand={expandProps} className={`glass-strong text-[var(--app-text)] ${full ? "h-[88dvh]" : "h-[46dvh] min-h-[330px]"} max-h-[88dvh] md:h-[520px] md:max-h-[80dvh] border border-[var(--glass-line)] transition-[height] duration-300 ease-out`} desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[448px]">
      <div className="px-4 pt-1 pb-3 flex items-center justify-between shrink-0">
        <h2 className="font-extrabold text-[17px]">{title}</h2>
        <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-gray-500 press"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" /></svg></button>
      </div>

      {/* What is being shared, with the note written right under it */}
      {allowNote && (
        <div className="mx-4 mb-3 rounded-2xl border border-[var(--glass-line)] bg-black/[0.03] dark:bg-white/[0.04] overflow-hidden shrink-0">
          {preview && (
            <div className="flex items-center gap-3 p-2.5">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/10 shrink-0">
                {preview.image ? (isVideoUrl(preview.image) ? <video src={`${preview.image}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <img src={preview.image} alt="" className="w-full h-full object-cover" />) : null}
              </div>
              <div className="min-w-0">
                {preview.subtitle && <p className="text-[13px] font-bold truncate">{preview.subtitle}</p>}
                {preview.title && <p className="text-xs text-gray-500 line-clamp-1 break-words">{preview.title}</p>}
              </div>
            </div>
          )}
          <div className={`px-3 ${preview ? "border-t border-[var(--glass-line)]" : ""}`}>
            <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))} rows={1} placeholder="Add a message..." aria-label="Message to send with this" className="w-full bg-transparent outline-none resize-none text-[16px] py-2.5 max-h-24" />
          </div>
        </div>
      )}

      <div className="flex gap-1 px-3 pb-3 snap-x no-scrollbar [touch-action:pan-y] shrink-0">
        <button onClick={copy} className={target}><span className={`${bubble} bg-black/5 dark:bg-white/10`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg></span><span className="text-[11px] font-semibold">Copy link</span></button>
        <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer")} className={target}><span className={`${bubble} bg-[#25D366] text-white`}><svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4z" /></svg></span><span className="text-[11px] font-semibold">WhatsApp</span></button>
        <button onClick={native} className={target}><span className={`${bubble} bg-black/5 dark:bg-white/10`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13" /></svg></span><span className="text-[11px] font-semibold">More</span></button>
      </div>

      <div data-sheet-scroll className="flex-1 overflow-y-auto overscroll-contain no-scrollbar px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {list.length === 0 ? <p className="text-center text-gray-500 text-sm mt-8">No people found.</p> : list.map((p) => {
          const done = sent.includes(p.id);
          return (
            <div key={p.id} className="flex items-center justify-between py-2 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar url={p.avatar_url} name={p.username} size={42} />
                <div className="min-w-0"><p className="font-bold text-sm truncate">{p.username}</p><p className="text-xs text-gray-500 truncate">{p.display_name}{following.includes(p.id) ? " · Following" : ""}</p></div>
              </div>
              <button onClick={() => send(p)} disabled={done || sending === p.id} className={`min-w-[76px] h-9 px-4 rounded-full text-sm font-bold shrink-0 press transition-colors ${done ? "bg-black/5 dark:bg-white/10 text-gray-500" : "bg-blue-500 text-white"}`}>{done ? "Sent" : sending === p.id ? "..." : "Send"}</button>
            </div>
          );
        })}
      </div>
      {toast && <div className="absolute bottom-6 left-1/2 -translate-x-1/2 toast-pill px-5 min-h-[44px] flex items-center rounded-full text-[13.5px] anim-pop">{toast}</div>}
    </BottomSheet>
  );
}
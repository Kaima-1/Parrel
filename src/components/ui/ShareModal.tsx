"use client";
import BottomSheet from "@/components/ui/BottomSheet";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { getFollowingIds, getOrCreateConversation } from "@/lib/social";

interface ShareModalProps {
  /** Path such as /product/123. The full link is built from the current origin. */
  path?: string;
  /** Raw text to send instead of a link, used when forwarding a chat message. */
  text?: string;
  title?: string;
  onClose: () => void;
}

// Shares a link (product, store, post) to a chat, WhatsApp or the clipboard.
export default function ShareModal({ path = "", text, title = "Share", onClose }: ShareModalProps) {
  const supabase = createClient();
  const [me, setMe] = useState<string | null>(null);
  const [people, setPeople] = useState<any[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const url = text ?? (typeof window !== "undefined" ? `${window.location.origin}${path}` : path);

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

  const send = async (person: any) => {
    if (!me || sent.includes(person.id)) return;
    try {
      const convId = await getOrCreateConversation(supabase, me, person.id);
      const { error } = await supabase.from("messages").insert({ conversation_id: convId, sender_id: me, content: url });
      if (error) throw error;
      await supabase.from("chat_settings").update({ is_deleted: false }).eq("user_id", person.id).eq("other_user_id", me);
      setSent((s) => [...s, person.id]);
    } catch (err) {
      console.error(err);
      setToast("Could not send. Please try again.");
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setToast("Link copied"); } catch { setToast("Could not copy link."); }
  };

  const q = query.trim().toLowerCase();
  const list = people
    .filter((p) => !q || p.username?.toLowerCase().includes(q) || p.display_name?.toLowerCase().includes(q))
    .sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)));

  return (
    <BottomSheet onClose={onClose} z={300} className="bg-white dark:bg-[#16181C] text-gray-900 dark:text-white h-[70dvh] md:h-[520px]" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[448px]">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
          <h2 className="font-bold flex-1 text-center">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="p-1 text-gray-500"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div className="p-4 flex gap-3 shrink-0">
          <button onClick={copy} className="flex-1 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-700">Copy link</button>
          <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(url)}`, "_blank", "noopener,noreferrer")} className="flex-1 py-2 rounded-xl bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-sm font-semibold">WhatsApp</button>
        </div>
        <div className="px-4 pb-2 shrink-0">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people" className="w-full bg-gray-100 dark:bg-[#0f1114] rounded-xl px-3 py-2 text-sm outline-none" />
        </div>
        <div data-sheet-scroll className="flex-1 overflow-y-auto overscroll-contain no-scrollbar px-4 pb-4">
          {list.length === 0 ? <p className="text-center text-gray-500 text-sm mt-8">No people found.</p> : list.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-2 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar url={p.avatar_url} name={p.username} size={40} />
                <div className="min-w-0"><p className="font-semibold text-sm truncate">{p.username}</p><p className="text-xs text-gray-500 truncate">{p.display_name}</p></div>
              </div>
              <button onClick={() => send(p)} disabled={sent.includes(p.id)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold shrink-0 ${sent.includes(p.id) ? "bg-gray-100 dark:bg-gray-800 text-gray-500" : "bg-blue-500 text-white hover:bg-blue-600"}`}>{sent.includes(p.id) ? "Sent" : "Send"}</button>
            </div>
          ))}
        </div>
        {toast && <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-full text-sm font-semibold anim-pop">{toast}</div>}
    </BottomSheet>
  );
}

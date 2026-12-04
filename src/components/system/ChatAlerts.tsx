"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import Avatar from "@/components/ui/Avatar";
import { TypingDots, VoiceWave } from "@/components/ui/TypingDots";

type Kind = "typing" | "voice";
type Note = { id: number; from: string; name: string; avatar: string | null; kind: Kind };
type Who = { name: string; avatar: string | null; muted: boolean; at: number };

/** Listens on this person's inbox channel. Shows a short banner when someone is typing or recording a voice note (any page except Chats),
 *  and tells the nav bar to re-check the unread dot when a message arrives. */
export default function ChatAlerts() {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const inChat = pathname.startsWith("/chat");
  const inChatRef = useRef(inChat);
  const [uid, setUid] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [shown, setShown] = useState(false);
  const who = useRef(new Map<string, Who>());
  const quietUntil = useRef(new Map<string, number>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startY = useRef<number | null>(null);

  function hide(delay = 250) {
    if (timer.current) clearTimeout(timer.current);
    setShown(false);
    setTimeout(() => setNote(null), delay);
  }

  useEffect(() => { inChatRef.current = inChat; if (inChat) hide(0); }, [inChat]);

  // Tapping a push alert: the service worker sends the page to open, and leaves a short-lived note when the app was closed
  useEffect(() => {
    let last = { url: "", at: 0 };
    const go = (url?: string) => {
      if (!url || !url.startsWith("/")) return;
      if (url === location.pathname + location.search) return;
      if (last.url === url && Date.now() - last.at < 3000) return;
      last = { url, at: Date.now() };
      router.push(url);
    };
    const take = async () => {
      try {
        const c = await caches.open("parrel-open");
        const r = await c.match("/__open");
        if (!r) return;
        await c.delete("/__open");
        const d = await r.json();
        if (Date.now() - d.at < 60_000) go(d.url);
      } catch { /* no cache here */ }
    };
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type !== "parrel:open") return;
      go(e.data.url);
      caches.open("parrel-open").then((c) => c.delete("/__open")).catch(() => {});
    };
    const onVis = () => { if (document.visibilityState === "visible") take(); };
    take();
    navigator.serviceWorker?.addEventListener("message", onMsg);
    document.addEventListener("visibilitychange", onVis);
    return () => { navigator.serviceWorker?.removeEventListener("message", onMsg); document.removeEventListener("visibilitychange", onVis); };
  }, [router]);

  useEffect(() => {
    let off = false;
    const load = () => getAuthUser(supabase).then(({ data }) => { if (!off) setUid(data.user?.id || null); });
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => { off = true; sub.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (!uid) return;
    const lookup = async (id: string): Promise<Who | null> => {
      const hit = who.current.get(id);
      if (hit && Date.now() - hit.at < 60_000) return hit;
      const [{ data: p }, { data: s }] = await Promise.all([
        supabase.from("profiles").select("username, display_name, avatar_url").eq("id", id).maybeSingle(),
        supabase.from("chat_settings").select("is_muted").eq("user_id", uid).eq("other_user_id", id).maybeSingle(),
      ]);
      if (!p) return null;
      const w = { name: p.display_name || p.username, avatar: p.avatar_url || null, muted: !!s?.is_muted, at: Date.now() };
      who.current.set(id, w);
      return w;
    };
    const onLive = async (kind: Kind, from?: string) => {
      if (!from || from === uid) return;
      // The chat list listens for this, so it can show the typing dots or the voice note wave on the row
      window.dispatchEvent(new CustomEvent("parrel:live", { detail: { from, kind } }));
      if (inChatRef.current) return;
      // Typing and voice notes are limited separately, so a voice note shows the moment it starts even right after typing
      const key = `${from}:${kind}`;
      if ((quietUntil.current.get(key) || 0) > Date.now()) return;
      quietUntil.current.set(key, Date.now() + 20_000);
      const w = await lookup(from);
      if (!w || w.muted || inChatRef.current) return;
      setNote({ id: Date.now(), from, name: w.name, avatar: w.avatar, kind });
      requestAnimationFrame(() => setShown(true));
      haptic(8);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => hide(), kind === "voice" ? 4000 : 3200);
    };
    const channel = supabase.channel(`inbox:${uid}`);
    channel
      .on("broadcast", { event: "typing" }, ({ payload }: any) => onLive("typing", payload?.from))
      .on("broadcast", { event: "voice" }, ({ payload }: any) => onLive("voice", payload?.from))
      .on("broadcast", { event: "msg" }, () => window.dispatchEvent(new Event("parrel:chat-refresh")))
      .on("broadcast", { event: "del" }, () => window.dispatchEvent(new Event("parrel:chat-refresh")))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, supabase]);

  if (!note || inChat) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[1000] flex justify-center px-3 pointer-events-none" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 6px)" }}>
      <button
        key={note.id}
        onClick={() => { hide(); router.push(`/chat?with=${note.from}`); }}
        onTouchStart={(e) => { startY.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { if (startY.current !== null && startY.current - e.changedTouches[0].clientY > 20) hide(); startY.current = null; }}
        className={`pointer-events-auto w-full max-w-[26rem] flex items-center gap-3.5 text-left rounded-[34px] border border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#0b0b2e]/95 backdrop-blur-xl shadow-2xl pl-3.5 pr-5 py-3.5 transition-all duration-200 ${shown ? "translate-y-0 opacity-100" : "-translate-y-8 opacity-0"}`}
      >
        <Avatar url={note.avatar} name={note.name} size={52} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-[17px] font-bold text-gray-900 dark:text-white truncate">{note.name}</span>
            <span className="text-[13px] text-gray-400 shrink-0">now</span>
          </span>
          <span className="block mt-1 text-gray-500 dark:text-gray-400 h-5">
            {note.kind === "voice" ? <VoiceWave size="md" /> : <TypingDots size="md" />}
          </span>
        </span>
      </button>
    </div>
  );
}

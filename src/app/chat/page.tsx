"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import MessageBubble from "@/features/chat/MessageBubble";
import SharedHistory from "@/features/chat/SharedHistory";
import ShareModal from "@/components/ui/ShareModal";
import { classifyMessage, previewText } from "@/features/chat/SharedPreview";
import { useStories } from "@/components/providers/StoriesProvider";
import { getFollowingIds, getOrCreateConversation, groupStories, uploadMedia } from "@/lib/social";

const first = (v: any) => (Array.isArray(v) ? v[0] : v);
const EMOJIS = ["😀", "😂", "😍", "🥰", "😎", "🤔", "😢", "😡", "🙏", "👍", "👏", "🔥", "🎉", "❤️", "💯", "🙌"];

function ChatContent() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  // /chat?with=<userId> is a conversation. /chat alone is the list, so the phone back button returns to it.
  const withId = params.get("with") || params.get("sellerId");
  const { stories, openGroups, refresh: refreshStories } = useStories();

  const [user, setUser] = useState<any>(null);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [activeChats, setActiveChats] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [reactions, setReactions] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [replyTo, setReplyTo] = useState<any>(null);
  const [sendError, setSendError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [forwardMsg, setForwardMsg] = useState<any>(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherOnline, setOtherOnline] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [quickMenu, setQuickMenu] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const roomChannel = useRef<any>(null);
  const typingTimer = useRef<any>(null);
  const lastTypingSent = useRef(0);
  const convRef = useRef<string | null>(null);
  const messagesRef = useRef<any[]>([]);
  convRef.current = conversationId;
  messagesRef.current = messages;

  // ---------- Loading ----------
  const fetchActiveChats = useCallback(async (uid: string) => {
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, user1_id, user2_id, user1:profiles!conversations_user1_id_fkey(*), user2:profiles!conversations_user2_id_fkey(*)")
      .or(`user1_id.eq.${uid},user2_id.eq.${uid}`);
    if (!convs) return;

    const ids = convs.map((c: any) => c.id);
    const [{ data: settings }, { data: unreadRows }] = await Promise.all([
      supabase.from("chat_settings").select("*").eq("user_id", uid),
      ids.length ? supabase.from("messages").select("conversation_id").in("conversation_id", ids).neq("sender_id", uid).eq("is_read", false) : Promise.resolve({ data: [] as any[] }),
    ]);
    const settingsMap = new Map<string, any>((settings || []).map((s: any) => [s.other_user_id, s]));
    const unread = new Map<string, number>();
    (unreadRows || []).forEach((r: any) => unread.set(r.conversation_id, (unread.get(r.conversation_id) || 0) + 1));

    const rows = await Promise.all(convs.map(async (conv: any) => {
      const other = first(conv.user1_id === uid ? conv.user2 : conv.user1);
      if (!other) return null;
      const s = settingsMap.get(other.id);
      if (s?.is_deleted) return null;
      const { data: msgs } = await supabase.from("messages").select("*").eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(1);
      return {
        conversationId: conv.id,
        user: other,
        lastMessage: msgs && msgs.length > 0 ? msgs[0] : null,
        unreadCount: unread.get(conv.id) || 0,
        isMuted: !!s?.is_muted,
        isPinned: !!s?.is_pinned,
        isUnread: !!s?.is_unread,
      };
    }));

    const list = rows.filter(Boolean) as any[];
    list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const ta = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
      const tb = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
      return tb - ta;
    });
    setActiveChats(list);
  }, [supabase]);

  const loadReactions = useCallback(async () => {
    const ids = messagesRef.current.map((m) => m.id);
    if (ids.length === 0) return setReactions([]);
    const { data } = await supabase.from("message_reactions").select("id, message_id, user_id, emoji").in("message_id", ids);
    setReactions(data || []);
  }, [supabase]);

  const markRead = useCallback(async (convId: string, uid: string) => {
    const { error } = await supabase.from("messages").update({ is_read: true }).eq("conversation_id", convId).neq("sender_id", uid).eq("is_read", false);
    if (!error) fetchActiveChats(uid);
  }, [supabase, fetchActiveChats]);

  const startConversation = useCallback(async (other: any, me: any) => {
    setSelectedUser(other);
    setShowNewMessageModal(false);
    setShowDetails(false);
    setShowEmoji(false);
    setReplyTo(null);
    setMessages([]);
    setReactions([]);
    setOtherTyping(false);
    setSendError("");
    try {
      const convId = await getOrCreateConversation(supabase, me.id, other.id);
      setConversationId(convId);
      const { data: msgs } = await supabase.from("messages").select("*").eq("conversation_id", convId).order("created_at", { ascending: true });
      setMessages(msgs || []);
      messagesRef.current = msgs || [];
      loadReactions();
      await supabase.from("chat_settings").upsert({ user_id: me.id, other_user_id: other.id, is_unread: false, is_deleted: false }, { onConflict: "user_id,other_user_id" });
      markRead(convId, me.id);
    } catch (err) {
      console.error(err);
      setSendError("Could not open this conversation.");
    }
  }, [supabase, loadReactions, markRead]);

  useEffect(() => {
    setMounted(true);
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      setUser(user);
      const [{ data: profilesData }, { data: mine }, following] = await Promise.all([
        supabase.from("profiles").select("*").neq("id", user.id),
        supabase.from("profiles").select("id, username, avatar_url").eq("id", user.id).maybeSingle(),
        getFollowingIds(supabase, user.id),
      ]);
      setAllUsers(profilesData || []);
      setMyProfile(mine);
      setFollowingIds(following);
      await fetchActiveChats(user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openChat = (other: any) => router.push(`/chat?with=${other.id}`);
  const closeChat = () => { setShowDetails(false); router.push("/chat"); };

  // The address bar decides which conversation is open
  useEffect(() => {
    if (!user) return;
    if (!withId) { setSelectedUser(null); setConversationId(null); setShowDetails(false); return; }
    if (selectedUser?.id === withId) return;
    (async () => {
      let target = allUsers.find((p: any) => p.id === withId);
      if (!target) {
        const { data } = await supabase.from("profiles").select("*").eq("id", withId).maybeSingle();
        target = data;
      }
      if (target && target.id !== user.id) startConversation(target, user);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withId, user, allUsers.length]);

  // ---------- Realtime: messages, receipts, unsends and reactions ----------
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("chat-inbox")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload: any) => {
        const m = payload.new;
        if (m.conversation_id === convRef.current) {
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          if (m.sender_id !== user.id) markRead(m.conversation_id, user.id);
        }
        fetchActiveChats(user.id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload: any) => {
        setMessages((prev) => prev.map((x) => (x.id === payload.new.id ? { ...x, ...payload.new } : x)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload: any) => {
        setMessages((prev) => prev.filter((x) => x.id !== payload.old.id));
        fetchActiveChats(user.id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => { loadReactions(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, supabase, fetchActiveChats, loadReactions, markRead]);

  // ---------- Typing indicator and online status ----------
  useEffect(() => {
    if (!conversationId || !user || !selectedUser) return;
    const channel = supabase.channel(`room:${conversationId}`, { config: { presence: { key: user.id } } });
    channel
      .on("broadcast", { event: "typing" }, () => {
        setOtherTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setOtherTyping(false), 3000);
      })
      .on("presence", { event: "sync" }, () => setOtherOnline(Object.keys(channel.presenceState()).includes(selectedUser.id)))
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") await channel.track({ at: new Date().toISOString() });
      });
    roomChannel.current = channel;
    return () => { clearTimeout(typingTimer.current); supabase.removeChannel(channel); roomChannel.current = null; setOtherOnline(false); };
  }, [conversationId, user, selectedUser, supabase]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, otherTyping, selectedUser]);

  useEffect(() => {
    if (!showDetails) return;
    const handler = (e: MouseEvent) => {
      if (window.innerWidth < 768) return;
      const t = e.target as Element;
      if (!t.closest?.("[data-details-panel]") && !t.closest?.("[data-details-trigger]") && !t.closest?.("[data-msg-popup]")) setShowDetails(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showDetails]);

  useEffect(() => {
    if (!quickMenu) return;
    const handler = (e: MouseEvent | TouchEvent) => { if (!(e.target as Element).closest?.("[data-quick-menu]")) setQuickMenu(null); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("touchstart", handler); };
  }, [quickMenu]);

  // ---------- Actions ----------
  const postMessage = async (content: string) => {
    if (!conversationId || !user) return;
    setSendError("");
    const id = crypto.randomUUID();
    const row = { id, conversation_id: conversationId, sender_id: user.id, content, reply_to_id: replyTo?.id ?? null, is_read: false, created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, row]);
    setReplyTo(null);
    const { error } = await supabase.from("messages").insert({ id, conversation_id: conversationId, sender_id: user.id, content, reply_to_id: row.reply_to_id });
    if (error) {
      console.error(error);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setSendError("Message not sent. Please try again.");
      return false;
    }
    fetchActiveChats(user.id);
    return true;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text) return;
    setNewMessage("");
    setShowEmoji(false);
    const ok = await postMessage(text);
    if (ok === false) setNewMessage(text);
  };

  const sendAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    setUploading(true);
    try {
      await postMessage(await uploadMedia(supabase, user.id, file, "chat"));
    } catch (err) {
      console.error(err);
      setSendError("Could not upload that file.");
    } finally {
      setUploading(false);
    }
  };

  const onTyping = (value: string) => {
    setNewMessage(value);
    if (Date.now() - lastTypingSent.current > 2000) {
      lastTypingSent.current = Date.now();
      roomChannel.current?.send({ type: "broadcast", event: "typing", payload: {} });
    }
  };

  const unsend = async (m: any) => {
    if (!window.confirm("Unsend this message for everyone?")) return;
    const before = messages;
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    const { error } = await supabase.from("messages").delete().eq("id", m.id).eq("sender_id", user.id);
    if (error) { console.error(error); setMessages(before); setSendError("Could not unsend that message."); return; }
    fetchActiveChats(user.id);
  };

  const react = async (m: any, emoji: string) => {
    const mine = reactions.find((r) => r.message_id === m.id && r.user_id === user.id);
    try {
      if (mine && mine.emoji === emoji) {
        setReactions((prev) => prev.filter((r) => r.id !== mine.id));
        const { error } = await supabase.from("message_reactions").delete().eq("id", mine.id);
        if (error) throw error;
      } else if (mine) {
        setReactions((prev) => prev.map((r) => (r.id === mine.id ? { ...r, emoji } : r)));
        const { error } = await supabase.from("message_reactions").update({ emoji }).eq("id", mine.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("message_reactions").insert({ message_id: m.id, user_id: user.id, emoji });
        if (error) throw error;
        loadReactions();
      }
    } catch (err) {
      console.error(err);
      loadReactions();
    }
  };

  const saveChatSetting = async (otherId: string, updates: Record<string, boolean>) => {
    const { data: existing } = await supabase.from("chat_settings").select("id").eq("user_id", user.id).eq("other_user_id", otherId).maybeSingle();
    const { error } = existing
      ? await supabase.from("chat_settings").update(updates).eq("id", existing.id)
      : await supabase.from("chat_settings").insert({ user_id: user.id, other_user_id: otherId, ...updates });
    if (error) throw error;
  };

  const handleQuickAction = async (action: "unread" | "pin" | "mute" | "delete", chat: any) => {
    try {
      const updates: Record<string, boolean> = {};
      if (action === "mute") updates.is_muted = !chat.isMuted;
      if (action === "pin") updates.is_pinned = !chat.isPinned;
      if (action === "unread") updates.is_unread = true;
      if (action === "delete") updates.is_deleted = true;
      await saveChatSetting(chat.user.id, updates);
      setQuickMenu(null);
      if (action === "delete" && selectedUser?.id === chat.user.id) { setShowDetails(false); router.push("/chat"); }
      await fetchActiveChats(user.id);
    } catch (err) {
      console.error(err);
      setSendError("Could not update that chat. Please try again.");
    }
  };

  const addStory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    try {
      const url = await uploadMedia(supabase, user.id, file, "story");
      const { error } = await supabase.from("stories").insert({ user_id: user.id, media_url: url });
      if (error) throw error;
      await refreshStories();
    } catch (err) {
      console.error(err);
      setSendError("Could not post your story.");
    }
  };

  // ---------- Derived ----------
  const formatTime = (d: string) => new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const formatDate = (d: string) => {
    const date = new Date(d);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return "Today";
    const y = new Date(today); y.setDate(y.getDate() - 1);
    if (date.toDateString() === y.toDateString()) return "Yesterday";
    return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  };
  const grouped = messages.reduce((acc: Record<string, any[]>, m) => { (acc[formatDate(m.created_at)] = acc[formatDate(m.created_at)] || []).push(m); return acc; }, {});
  const lastMineId = [...messages].reverse().find((m) => m.sender_id === user?.id)?.id;
  const messageById = (id?: string | null) => (id ? messages.find((m) => m.id === id) : null);

  const friendStories = stories.filter((s) => s.user_id === user?.id || followingIds.includes(s.user_id));
  const allGroups = groupStories(friendStories);
  const mineGroup = allGroups.find((g) => g.user.id === user?.id);
  const orderedGroups = [
    ...(mineGroup ? [mineGroup] : []),
    ...allGroups.filter((g) => g.user.id !== user?.id).sort((a, b) => new Date(b.stories[b.stories.length - 1].created_at).getTime() - new Date(a.stories[a.stories.length - 1].created_at).getTime()),
  ];
  const latestStoryFor = (uid: string) => {
    const mine = stories.filter((s) => s.user_id === uid);
    return mine.length ? mine[mine.length - 1] : null;
  };

  if (!mounted || !user) return null;

  const selectedChat = selectedUser ? activeChats.find((c) => c.user.id === selectedUser.id) : null;
  const selectedStory = selectedUser ? latestStoryFor(selectedUser.id) : null;
  const filteredChats = activeChats.filter((c) => c.user.username?.toLowerCase().includes(searchQuery.toLowerCase()));
  const sharedPhotos = messages.filter((m) => classifyMessage(m.content).kind === "image").slice(-9).reverse();

  return (
    <div className="flex flex-col md:flex-row h-[100dvh] bg-white dark:bg-black text-gray-900 dark:text-gray-100 transition-colors overflow-hidden">
      <div className={selectedUser ? "max-md:hidden md:contents" : "contents"}><Navbar /></div>

      <div className={`flex-1 min-h-0 min-w-0 flex overflow-hidden ${selectedUser ? "" : "pb-14 md:pb-0"}`}>
        {/* ===== Conversation list ===== */}
        <div className={`w-full md:w-[380px] shrink-0 min-h-0 bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800 flex-col ${selectedUser ? "hidden md:flex" : "flex"}`}>
          <div className="p-4 flex items-center justify-between">
            <h2 className="text-xl font-bold truncate">Messages</h2>
            <button onClick={() => setShowNewMessageModal(true)} aria-label="New message" className="p-2 rounded-full text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 transition-all">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </button>
          </div>

          {/* Friend stories, only above the conversation list */}
          <div className="px-4 pb-3 flex gap-4 overflow-x-auto overflow-y-hidden no-scrollbar shrink-0">
            <div className="flex flex-col items-center shrink-0 w-16">
              <div className="relative">
                <button onClick={() => (mineGroup ? openGroups(orderedGroups, 0) : document.getElementById("chat-story-upload")?.click())} aria-label="Your story">
                  <Avatar url={myProfile?.avatar_url} name={myProfile?.username} size={56} ring={!!mineGroup} />
                </button>
                <label htmlFor="chat-story-upload" className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold border-2 border-white dark:border-black cursor-pointer">+</label>
                <input id="chat-story-upload" type="file" accept="image/*,video/*" className="hidden" onChange={addStory} />
              </div>
              <span className="text-xs mt-1 truncate w-16 text-center">Your story</span>
            </div>
            {orderedGroups.filter((g) => g.user.id !== user.id).map((g) => (
              <button key={g.user.id} onClick={() => openGroups(orderedGroups, orderedGroups.findIndex((x) => x.user.id === g.user.id))} className="flex flex-col items-center shrink-0 w-16">
                <Avatar url={g.user.avatar_url} name={g.user.username} size={56} ring />
                <span className="text-xs mt-1 truncate w-16 text-center">{g.user.username}</span>
              </button>
            ))}
          </div>

          <div className="px-4 pb-3 border-b border-gray-100 dark:border-gray-800 shrink-0">
            <input type="text" placeholder="Search chats" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-gray-100 dark:bg-[#16181C] border border-transparent rounded-xl px-4 py-2 text-sm focus:bg-white dark:focus:bg-black focus:border-gray-200 dark:focus:border-gray-700 outline-none transition-all" />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pb-24">
            {filteredChats.length === 0 && <p className="text-center text-gray-500 text-sm py-10">No conversations yet.</p>}
            {filteredChats.map((chat) => {
              const story = latestStoryFor(chat.user.id);
              const unread = chat.unreadCount > 0 || chat.isUnread;
              return (
                <div key={chat.conversationId} onClick={() => openChat(chat.user)} className={`relative flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-[#16181C] transition-colors ${selectedUser?.id === chat.user.id ? "bg-gray-50 dark:bg-[#16181C]" : ""}`}>
                  <Avatar url={story ? story.media_url : chat.user.avatar_url} name={chat.user.username} size={52} ring={!!story} userId={chat.user.id} username={chat.user.username} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`truncate ${unread ? "font-bold" : "font-medium"}`}>{chat.user.username}</p>
                      {chat.isPinned && <span className="text-[10px] text-gray-400">PINNED</span>}
                      {chat.isMuted && <span className="text-[10px] text-gray-400">MUTED</span>}
                      {chat.lastMessage && <span className="ml-auto text-[11px] text-gray-400 shrink-0">{formatTime(chat.lastMessage.created_at)}</span>}
                    </div>
                    <p className={`text-sm truncate ${unread ? "text-black dark:text-white font-semibold" : "text-gray-500 dark:text-gray-400"}`}>
                      {chat.lastMessage ? `${chat.lastMessage.sender_id === user.id ? "You: " : ""}${previewText(chat.lastMessage.content)}` : "Start a conversation"}
                    </p>
                  </div>
                  {chat.unreadCount > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-blue-500 text-white text-[11px] font-bold flex items-center justify-center">{chat.unreadCount > 9 ? "9+" : chat.unreadCount}</span>}
                  {chat.unreadCount === 0 && chat.isUnread && <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />}

                  <div data-quick-menu className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => setQuickMenu(quickMenu === chat.user.id ? null : chat.user.id)} aria-label="Chat options" className="p-2 text-gray-400 hover:text-black dark:hover:text-white">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
                    </button>
                    {quickMenu === chat.user.id && (
                      <div className="absolute right-0 top-full w-48 bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-800 rounded-xl shadow-xl z-50 py-1 anim-pop">
                        <button onClick={() => handleQuickAction("unread", chat)} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">Mark as unread</button>
                        <button onClick={() => handleQuickAction("pin", chat)} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">{chat.isPinned ? "Unpin" : "Pin"}</button>
                        <button onClick={() => handleQuickAction("mute", chat)} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">{chat.isMuted ? "Unmute" : "Mute"}</button>
                        <button onClick={() => handleQuickAction("delete", chat)} className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ===== Chat room ===== */}
        <div className={`relative flex-1 min-w-0 min-h-0 flex-col bg-white dark:bg-black ${selectedUser ? "flex" : "hidden md:flex"}`}>
          {selectedUser ? (
            <>
              <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-white/90 dark:bg-black/90 backdrop-blur-md shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button onClick={closeChat} aria-label="Back" className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <div className="relative shrink-0">
                    <Avatar url={selectedStory ? selectedStory.media_url : selectedUser.avatar_url} name={selectedUser.username} size={40} ring={!!selectedStory} userId={selectedUser.id} username={selectedUser.username} />
                    {otherOnline && <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-white dark:border-black" />}
                  </div>
                  <Link href={`/user/${selectedUser.username}`} className="min-w-0">
                    <h3 className="font-bold text-sm md:text-base leading-tight truncate">{selectedUser.display_name}</h3>
                    {(otherTyping || otherOnline) && <p className={`text-xs truncate ${otherTyping ? "text-blue-500 font-semibold" : "text-gray-500"}`}>{otherTyping ? "typing..." : "Active now"}</p>}
                  </Link>
                </div>
                <button data-details-trigger onClick={() => setShowDetails((v) => !v)} aria-label="Conversation details" className={`p-2 rounded-full transition-colors ${showDetails ? "bg-gray-100 dark:bg-gray-800" : "text-gray-600 dark:text-gray-300"}`}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar p-4 md:p-6 space-y-3">
                {Object.entries(grouped).map(([date, msgs]) => (
                  <div key={date} className="space-y-1.5">
                    <div className="flex justify-center my-3"><span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-[#16181C] px-3 py-1 rounded-full uppercase tracking-wider">{date}</span></div>
                    {msgs.map((m: any) => (
                      <MessageBubble
                        key={m.id}
                        message={m}
                        isMe={m.sender_id === user.id}
                        myId={user.id}
                        replyTo={messageById(m.reply_to_id)}
                        reactions={reactions.filter((r) => r.message_id === m.id)}
                        isLastMine={m.id === lastMineId}
                        onReact={(emoji) => react(m, emoji)}
                        onReply={() => setReplyTo(m)}
                        onForward={() => setForwardMsg(m)}
                        onUnsend={() => unsend(m)}
                        onOpenMedia={setLightbox}
                      />
                    ))}
                  </div>
                ))}
                {otherTyping && <div className="flex"><span className="px-4 py-2.5 rounded-2xl bg-[#EFEFEF] dark:bg-[#262626] text-gray-500 text-sm anim-fade">typing...</span></div>}
                <div ref={bottomRef} />
              </div>

              {sendError && <p className="px-4 pb-1 text-xs text-red-500 shrink-0">{sendError}</p>}
              {replyTo && (
                <div className="mx-3 md:mx-4 mb-1 px-3 py-2 rounded-xl bg-gray-100 dark:bg-[#16181C] flex items-center justify-between gap-3 shrink-0 anim-fade">
                  <p className="text-xs text-gray-600 dark:text-gray-400 truncate">Replying to {replyTo.sender_id === user.id ? "yourself" : `@${selectedUser.username}`}: {previewText(replyTo.content)}</p>
                  <button onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="text-gray-500 shrink-0">x</button>
                </div>
              )}
              {showEmoji && (
                <div className="mx-3 md:mx-4 mb-1 p-2 rounded-xl bg-gray-100 dark:bg-[#16181C] grid grid-cols-8 gap-1 shrink-0 anim-pop">
                  {EMOJIS.map((e) => <button key={e} type="button" onClick={() => setNewMessage((v) => v + e)} className="text-xl py-1 rounded-lg hover:bg-white dark:hover:bg-[#262626]">{e}</button>)}
                </div>
              )}
              <div className="p-3 md:p-4 bg-white dark:bg-black border-t border-gray-100 dark:border-gray-800 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <form onSubmit={sendMessage} className="flex items-center gap-1 border border-gray-300 dark:border-gray-700 rounded-full pl-2 pr-3 py-1 focus-within:border-gray-400 dark:focus-within:border-gray-500 transition-colors">
                  <button type="button" onClick={() => setShowEmoji((v) => !v)} aria-label="Emoji" className="p-2 text-gray-500 hover:text-gray-900 dark:hover:text-white text-lg leading-none">☺</button>
                  <input type="text" value={newMessage} onChange={(e) => onTyping(e.target.value)} placeholder="Message..." className="flex-1 min-w-0 bg-transparent border-none text-[15px] text-gray-900 dark:text-white focus:outline-none placeholder-gray-500 py-2" />
                  {newMessage.trim() ? (
                    <button type="submit" className="text-blue-500 font-bold text-sm px-2">Send</button>
                  ) : (
                    <label className="p-2 text-gray-500 hover:text-gray-900 dark:hover:text-white cursor-pointer" aria-label="Send a photo or video">
                      {uploading ? <span className="text-xs">...</span> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                      <input type="file" accept="image/*,video/*" className="hidden" onChange={sendAttachment} />
                    </label>
                  )}
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 p-8 text-center">
              <h2 className="text-xl font-bold text-black dark:text-white mb-2">Your messages</h2>
              <p className="text-sm max-w-sm">Send photos, posts and products to a friend. Pick a conversation or start a new one.</p>
            </div>
          )}

          {/* Details: a floating card on desktop so the chat keeps its width, a full page on phones */}
          {selectedUser && showDetails && (
            <div data-details-panel className="fixed inset-0 z-[80] md:absolute md:inset-auto md:right-3 md:top-[68px] md:bottom-3 md:w-[300px] md:z-30 bg-white dark:bg-black md:dark:bg-[#16181C] md:rounded-2xl md:border md:border-gray-200 md:dark:border-gray-800 md:shadow-2xl flex flex-col overflow-hidden anim-side">
              <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
                <h3 className="font-bold text-lg px-1">Details</h3>
                <button onClick={() => setShowDetails(false)} aria-label="Close details" className="p-2 text-gray-500"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
              </div>
              <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar p-4">
                <div className="flex flex-col items-center text-center mb-4">
                  <Avatar url={selectedStory ? selectedStory.media_url : selectedUser.avatar_url} name={selectedUser.username} size={72} ring={!!selectedStory} userId={selectedUser.id} username={selectedUser.username} className="text-2xl" />
                  <p className="font-bold text-lg mt-2 break-words max-w-full">{selectedUser.display_name}</p>
                  <p className="text-sm text-gray-500">@{selectedUser.username}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <Link href={`/user/${selectedUser.username}`} className="text-center py-2 rounded-xl bg-gray-100 dark:bg-[#262626] font-semibold text-sm hover:bg-gray-200 dark:hover:bg-[#333]">Profile</Link>
                  {selectedChat && <button onClick={() => handleQuickAction("mute", selectedChat)} className="py-2 rounded-xl bg-gray-100 dark:bg-[#262626] font-semibold text-sm hover:bg-gray-200 dark:hover:bg-[#333]">{selectedChat.isMuted ? "Unmute" : "Mute"}</button>}
                  {selectedChat && <button onClick={() => handleQuickAction("pin", selectedChat)} className="py-2 rounded-xl bg-gray-100 dark:bg-[#262626] font-semibold text-sm hover:bg-gray-200 dark:hover:bg-[#333]">{selectedChat.isPinned ? "Unpin" : "Pin"}</button>}
                  {selectedChat && <button onClick={() => handleQuickAction("delete", selectedChat)} className="py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-500 font-semibold text-sm hover:bg-red-100 dark:hover:bg-red-900/30">Delete</button>}
                </div>
                <SharedHistory messages={messages} onOpenMedia={setLightbox} />
              </div>
            </div>
          )}
        </div>

      </div>

      {forwardMsg && <ShareModal text={forwardMsg.content} title="Forward message" onClose={() => setForwardMsg(null)} />}

      {lightbox && (
        <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-4 anim-fade" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-w-full max-h-full object-contain" />
          <button onClick={() => setLightbox(null)} aria-label="Close" className="absolute top-4 right-4 text-white p-2"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
      )}

      {showNewMessageModal && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-fade" onClick={() => setShowNewMessageModal(false)}>
          <div className="bg-white dark:bg-[#16181C] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] anim-pop" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between relative">
              <h2 className="font-bold text-lg absolute left-1/2 -translate-x-1/2">New message</h2>
              <button onClick={() => setShowNewMessageModal(false)} aria-label="Close" className="ml-auto text-gray-500 z-10"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center gap-3">
              <span className="font-semibold text-sm">To:</span>
              <input type="text" placeholder="Search users..." value={modalSearchQuery} onChange={(e) => setModalSearchQuery(e.target.value)} className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm placeholder-gray-500" autoFocus />
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar p-2">
              {[...allUsers]
                .filter((u) => u.username?.toLowerCase().includes(modalSearchQuery.toLowerCase()))
                .sort((a, b) => Number(followingIds.includes(b.id)) - Number(followingIds.includes(a.id)))
                .map((u) => (
                  <button key={u.id} onClick={() => { setShowNewMessageModal(false); openChat(u); }} className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors text-left">
                    <Avatar url={u.avatar_url} name={u.username} size={40} />
                    <p className="font-semibold text-sm truncate">{u.username}</p>
                    {followingIds.includes(u.id) && <span className="ml-auto text-[10px] font-semibold text-blue-500">FOLLOWING</span>}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading chat...</div>}>
      <ChatContent />
    </Suspense>
  );
}

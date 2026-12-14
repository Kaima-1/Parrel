"use client";

import { measureFile } from "@/lib/mediaShape";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MediaTray from "@/features/chat/MediaTray";
import LoadingGate from "@/components/ui/LoadingGate";
import { getCache, getCacheAsync, cacheChatList, cacheChatMessages, forgetChatMessages, forgetPerson } from "@/lib/cache";
import { useIsoLayoutEffect } from "@/hooks/useIsoLayoutEffect";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import VideoEditor from "@/features/media/VideoEditor";
import { ReplyBar } from "@/features/chat/ReplyChip";
import { DetailsSkeleton } from "@/components/ui/PageSkeletons";
import Avatar from "@/components/ui/Avatar";
import { useOnlineUsers } from "@/lib/presence";
import { rememberPreview } from "@/lib/localPreview";
import MessageBubble from "@/features/chat/MessageBubble";
import { MENU_CARD } from "@/components/ui/menuStyles";
import SharedHistory, { Tab as DetailsTab } from "@/features/chat/SharedHistory";
import ShareModal from "@/components/ui/ShareModal";
import { classifyMessage, previewMessage } from "@/features/chat/SharedPreview";
import AttachmentViewer from "@/features/chat/media/AttachmentViewer";
import MediaViewer from "@/components/media/MediaViewer";
import FileViewer from "@/features/chat/media/FileViewer";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import Toast from "@/components/ui/Toast";
import UndoBar from "@/components/ui/UndoBar";
import AnchoredMenu from "@/components/ui/AnchoredMenu";
import { loadHiddenLocal, saveHiddenLocal, removeHiddenLocal } from "@/lib/hiddenMessages";
import { attKey, canDeleteSingleAttachment, filterHiddenAttachments, hiddenAttKey, pruneConfirmedHiddenAtts } from "@/lib/chatAttachments";
import { readJson, writeJson } from "@/lib/storage";
import CameraCapture from "@/features/chat/media/CameraCapture";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";
import PopRow from "@/components/ui/PopRow";
import OutboxBubble, { OutboxItem } from "@/features/chat/OutboxBubble";
import VoiceRecorder from "@/features/chat/media/VoiceRecorder";
import { LiveDots } from "@/components/ui/TypingDots";
import ViewModePicker from "@/features/chat/media/ViewModePicker";
import { Attachment, ViewMode, blobToFile, formatBytes, kindFromFile } from "@/features/chat/media/types";
import { haptic } from "@/lib/haptics";
import { textFieldFocused, useVisualViewport } from "@/hooks/useVisualViewport";
import { useHistoryLayer } from "@/hooks/useHistoryLayer";
import LongPressArea from "@/components/ui/LongPressArea";
import ActionOverlay from "@/components/ui/ActionOverlay";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import { ChatListSkeleton, ChatPageSkeleton, MessagesSkeleton } from "@/components/ui/PageSkeletons";
import { Skeleton } from "@/components/ui/Skeleton";
import CachedImage from "@/components/ui/CachedImage";
import { useStories } from "@/components/providers/StoriesProvider";
import { getFollowingIds, getOrCreateConversation, groupStories, hydratePosts, uploadMedia } from "@/lib/social";
import { registerPost, toFeedPost } from "@/lib/mediaFeed";
import { shareNative } from "@/lib/share";
import { isPhone } from "@/lib/deviceMedia";
import { first } from "@/lib/first";

// Bell icons shared by the chat options popup and the Details page, so Mute looks the same in both places
const BELL_ON = "M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.66V5a2 2 0 10-4 0v.34C7.67 6.17 6 8.39 6 11v3.2c0 .53-.21 1.04-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9";
const BELL_OFF = "M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.66V5a2 2 0 10-4 0v.34C7.67 6.17 6 8.39 6 11v3.2c0 .53-.21 1.04-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9M3 3l18 18";

// A real push pin, and the same pin with a slash for "Unpin"
const PIN_ICON = "M16 9V4h1a1 1 0 000-2H7a1 1 0 000 2h1v5a3 3 0 01-3 3v2h5.97v6l1 1 1-1v-6H19v-2a3 3 0 01-3-3z";
const PIN_OFF = PIN_ICON + "M3 3l18 18";

/** Icon for the Mute and Pin tiles: the slash draws in and out, and the bell rings or the pin tips when it changes */
function TileIcon({ d, slashed, kind }: { d: string; slashed: boolean; kind: "bell" | "pin" }) {
  const first = useRef(true);
  const [tick, setTick] = useState(0);
  useEffect(() => { if (first.current) { first.current = false; return; } setTick((t) => t + 1); }, [slashed]);
  const motion = tick === 0 ? "" : `${kind === "bell" ? "tile-bell" : "tile-pin"}-${tick % 2 ? "a" : "b"}`;
  return (
    <svg className={`w-5 h-5 ${motion}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
      <path strokeWidth={1.7} d={d} />
      <path d="M3 3l18 18" pathLength={1} strokeWidth={1.9} strokeDasharray={1} style={{ strokeDashoffset: slashed ? 0 : 1, transition: "stroke-dashoffset 0.4s cubic-bezier(0.4, 0, 0.2, 1)" }} />
    </svg>
  );
}

const EMPTY_REACTIONS: any[] = [];
const PAGE = 40; // messages loaded at a time, newest first, older ones load as you scroll up
const NEAR = 160; // px from the bottom that still counts as "at the bottom"
const SHOW_JUMP = 320; // px from the bottom before the jump button appears

const formatDate = (d: string) => {
  const date = new Date(d);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  const y = new Date(today); y.setDate(y.getDate() - 1);
  if (date.toDateString() === y.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
};
const EMOJIS = ["😀", "😂", "😍", "🥰", "😎", "🤔", "😢", "😡", "🙏", "👍", "👏", "🔥", "🎉", "❤️", "💯", "🙌"];

function ChatContent() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  // /chat?with=<userId> is a conversation. /chat alone is the list, so the phone back button returns to it.
  const urlWith = params.get("with") || params.get("sellerId");
  // The open conversation lives in local state and the address bar is kept in step with the History API.
  // That makes going back (button or swipe) a plain state change, with no server round trip in between.
  const [withId, setWithId] = useState<string | null>(urlWith);
  const pushed = useRef(false);
  useEffect(() => { setWithId(urlWith); }, [urlWith]);
  useEffect(() => {
    const onPop = () => {
      const sp = new URLSearchParams(window.location.search);
      pushed.current = false;
      const next = sp.get("with") || sp.get("sellerId");
      // System back can land on the list while the keyboard is still up; drop focus first so the list never inherits the keyboard height.
      if (!next) (document.activeElement as HTMLElement | null)?.blur();
      setWithId(next);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const { stories, openGroups, refresh: refreshStories } = useStories();

  const [user, setUser] = useState<any>(null);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  // The chat list is remembered between visits, so coming back to Messages shows it straight away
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
  // Messages that were refused (restricted words or a chat ban) stay on screen with a red alert and a grey notice, like Instagram
  const [refused, setRefused] = useState<{ id: string; text: string; kind: "words" | "ban"; conversationId: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  // Media on its way: shown in the chat straight away with a progress ring, and kept (with Retry) if it does not go through
  const [outbox, setOutbox] = useState<(OutboxItem & { mode: ViewMode; seconds: number; done: (Attachment | null)[]; conversationId: string; hd?: boolean })[]>([]);
  const cancelledOutbox = useRef<Set<string>>(new Set());
  const [showEmoji, setShowEmoji] = useState(false);
  const [viewer, setViewer] = useState<{ items: Attachment[]; start: number; mode: ViewMode; timerSeconds?: number | null } | null>(null);
  const [postViewer, setPostViewer] = useState<{ id: string } | null>(null);
  const [pending, setPending] = useState<File[]>([]);
  const [pendingMode, setPendingMode] = useState<ViewMode>("keep");
  const [pendingSeconds, setPendingSeconds] = useState(5);
  const [pendingHd, setPendingHd] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [captured, setCaptured] = useState<{ blob: Blob; kind: "image" | "video" } | null>(null);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const openImage = (url: string) => setViewer({ items: [{ url, kind: "image" }], start: 0, mode: "keep" });
  const [pendingPreviews, setPendingPreviews] = useState<{ file: File; url: string; kind: string }[]>([]);
  useEffect(() => {
    const list = pending.map((f) => ({ file: f, url: URL.createObjectURL(f), kind: kindFromFile(f, f.name) }));
    setPendingPreviews(list);
    return () => list.forEach((p) => URL.revokeObjectURL(p.url));
  }, [pending]);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [videoEdit, setVideoEdit] = useState<{ index: number } | null>(null);
  // Camera photo or video: the same editors as the tray, with Retake, view once or timer, and HD
  const [capMode, setCapMode] = useState<ViewMode>("keep");
  const [capSeconds, setCapSeconds] = useState(5);
  const [capHd, setCapHd] = useState(false);
  const [attachMenu, setAttachMenu] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [missed, setMissed] = useState(0);
  const [chatsLoaded, setChatsLoaded] = useState(false);
  useIsoLayoutEffect(() => {
    const c = getCache<any[]>("chats");
    if (c) { setActiveChats(c); setChatsLoaded(true); }
  }, []);
  // The device database is checked behind the first paint, in case the fast store missed
  useEffect(() => {
    getCacheAsync<any[]>("chats").then((c) => {
      if (!c) return;
      setActiveChats((prev) => (prev.length ? prev : c));
      setChatsLoaded(true);
    });
  }, []);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlderUi, setLoadingOlderUi] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const hasVideo = pendingPreviews.some((p) => p.kind === "video");
  useEffect(() => { if (hasVideo && pendingMode === "timer") setPendingMode("keep"); }, [hasVideo, pendingMode]);
  useEffect(() => { if (pending.length === 0) setPendingHd(false); }, [pending.length]);
  const [forwardMsg, setForwardMsg] = useState<any>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [peerHidden, setPeerHidden] = useState<Set<string>>(new Set());
  const [deleteAsk, setDeleteAsk] = useState<any[] | null>(null);
  // Selecting several messages by pressing and holding one, then tapping the rest
  const [selectingMsgs, setSelectingMsgs] = useState(false);
  const [selectedMsgs, setSelectedMsgs] = useState<Set<string>>(new Set());
  const [clearChatAsk, setClearChatAsk] = useState(false);
  // Deleting one photo or video out of a message that holds several
  const [deleteAtt, setDeleteAtt] = useState<{ m: any; url: string } | null>(null);
  const [hiddenAtt, setHiddenAtt] = useState<Set<string>>(new Set());
  const [chatDeleteAsk, setChatDeleteAsk] = useState<any>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [fileView, setFileView] = useState<Attachment | null>(null);
  const pendingDeletes = useRef<Map<string, { timer: any; commit: (keepalive?: boolean) => void | Promise<void> }>>(new Map());
  const attCommitQueue = useRef<Map<string, Promise<void>>>(new Map());
  const flushPendingDeletes = useCallback((keepalive = false) => {
    pendingDeletes.current.forEach((p) => { clearTimeout(p.timer); void p.commit(keepalive); });
  }, []);
  const onlineUsers = useOnlineUsers();
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherVoice, setOtherVoice] = useState(false);
  const [otherOnline, setOtherOnline] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [detailsTab, setDetailsTab] = useState<{ tab: DetailsTab; n: number } | null>(null);
  const [quickMenu, setQuickMenu] = useState<string | null>(null);
  const [chatSheet, setChatSheet] = useState<any | null>(null);
  const [detailsMenu, setDetailsMenu] = useState<"main" | "report" | "block" | null>(null);
  // Who is typing or recording a voice note right now, shown on their row in the list
  const [live, setLive] = useState<Record<string, "typing" | "voice">>({});
  // Only an open room follows the keyboard. The list keeps the normal page height, so the bottom bar sits where it does on every other page.
  // The list is locked to the screen as well (only the room hides the bottom bar), so iOS can never nudge the page and make the bars jump
  useVisualViewport(true, !!selectedUser);
  useHistoryLayer(!!selectedUser && showDetails, () => setShowDetails(false));

  const bottomRef = useRef<HTMLDivElement>(null);
  const roomChannel = useRef<any>(null);
  const typingTimer = useRef<any>(null);
  const lastTypingSent = useRef(0);
  const inboxChannel = useRef<any>(null);
  const convRef = useRef<string | null>(null);
  const messagesRef = useRef<any[]>([]);
  const activeChatsRef = useRef<any[]>([]);
  const hasMoreRef = useRef(false);
  const loadingOlder = useRef(false);
  const restoreScroll = useRef<{ height: number; top: number } | null>(null);
  const initialDone = useRef(false);
  const openingId = useRef<string | null>(null);
  const chatsTimer = useRef<any>(null);
  const usersLoaded = useRef(false);
  useLayoutEffect(() => {
    convRef.current = conversationId;
    messagesRef.current = messages;
    activeChatsRef.current = activeChats;
    hasMoreRef.current = hasMore;
  });

  // ---------- Loading ----------
  const fetchActiveChats = useCallback(async (uid: string) => {
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, user1_id, user2_id, user1:profiles!conversations_user1_id_fkey(*), user2:profiles!conversations_user2_id_fkey(*)")
      .or(`user1_id.eq.${uid},user2_id.eq.${uid}`);
    if (!convs) { setChatsLoaded(true); return; }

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

    const rawList = rows.filter(Boolean) as any[];
    const attMsgIds = rawList.filter((r) => r.lastMessage?.attachments?.length).map((r) => r.lastMessage.id);
    const hiddenAttSet = new Set<string>(readJson<string[]>("local", hiddenAttKey(uid), []));
    if (attMsgIds.length) {
      const { data: hiddenAttRows } = await supabase.from("hidden_attachments").select("message_id, url").eq("user_id", uid).in("message_id", attMsgIds);
      (hiddenAttRows || []).forEach((r: any) => hiddenAttSet.add(attKey(r.message_id, r.url)));
    }
    const list = rawList.map((r) => {
      if (!r.lastMessage?.attachments?.length || !hiddenAttSet.size) return r;
      const left = filterHiddenAttachments(r.lastMessage.id, r.lastMessage.attachments, hiddenAttSet);
      return left.length === r.lastMessage.attachments.length ? r : { ...r, lastMessage: { ...r.lastMessage, attachments: left } };
    });
    list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const ta = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
      const tb = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
      return tb - ta;
    });
    setActiveChats(list);
    cacheChatList(list);
    setChatsLoaded(true);
  }, [supabase]);

  // Several things can ask for a fresh list at once (a message arrives, you read it, you send one), so they share one fetch
  const refreshChats = useCallback((uid: string) => {
    clearTimeout(chatsTimer.current);
    chatsTimer.current = setTimeout(() => fetchActiveChats(uid), 120);
  }, [fetchActiveChats]);

  const loadReactions = useCallback(async () => {
    const ids = messagesRef.current.map((m) => m.id);
    if (ids.length === 0) return setReactions([]);
    const { data } = await supabase.from("message_reactions").select("id, message_id, user_id, emoji").in("message_id", ids);
    setReactions(data || []);
  }, [supabase]);

  const markRead = useCallback(async (convId: string, uid: string) => {
    const { error } = await supabase.from("messages").update({ is_read: true }).eq("conversation_id", convId).neq("sender_id", uid).eq("is_read", false);
    if (!error) refreshChats(uid);
  }, [supabase, refreshChats]);

  const startConversation = useCallback(async (other: any, me: any) => {
    if (openingId.current === other.id) return;
    openingId.current = other.id;
    // The room opens at once with the person's name and a skeleton, then fills in
    const cached = activeChatsRef.current.find((c) => c.user.id === other.id)?.conversationId ?? null;
    initialDone.current = false;
    nearBottom.current = true;
    loadingOlder.current = false;
    setSelectedUser(other);
    setConversationId(cached);
    setShowNewMessageModal(false);
    setShowDetails(false);
    setShowEmoji(false);
    setReplyTo(null);
    // The last messages seen in this chat are drawn at once while the fresh ones load
    const kept = cached ? getCache<any[]>(`msgs:${cached}`) : undefined;
    let hint: any[] | undefined = kept && kept.length ? kept : undefined;
    setMessages(hint ?? []);
    let fresh = false;
    // The device database copy is read alongside the fresh rows and only fills the screen if they are still on their way
    const hintP = cached && !hint ? getCacheAsync<any[]>(`msgs:${cached}`) : null;
    if (hintP) void hintP.then((rows) => {
      hint = rows;
      if (fresh || !rows || rows.length === 0 || openingId.current !== other.id || messagesRef.current.length > 0) return;
      setMessages(rows);
      setMessagesLoading(false);
    });
    setReactions([]);
    setHasMore(false);
    setShowJump(false);
    setMissed(0);
    setOtherTyping(false);
    setSendError("");
    setMessagesLoading(!(kept && kept.length));
    try {
      const convId = cached ?? (await getOrCreateConversation(supabase, me.id, other.id));
      if (openingId.current !== other.id) return;
      setConversationId(convId);
      const { data: rows } = await supabase.from("messages").select("*").eq("conversation_id", convId).order("created_at", { ascending: false }).limit(PAGE);
      if (openingId.current !== other.id) return;
      const msgs = (rows || []).slice().reverse();
      // Fresh rows win by id; the saved copy only adds messages older than the fresh page, so nothing deleted comes back
      const saved = (hintP ? await hintP : null) ?? hint ?? [];
      fresh = true;
      const oldest = msgs[0]?.created_at;
      const spare = saved.filter((m: any) => !msgs.some((x: any) => x.id === m.id) && (!oldest || String(m.created_at) < String(oldest)));
      const all = spare.length ? [...spare, ...msgs] : msgs;
      messagesRef.current = all;
      setHasMore((rows || []).length === PAGE);
      setMessages(all);
      setMessagesLoading(false);
      cacheChatMessages(convId, all);
      // A row deleted for everyone while this device was away has no tombstone; check the saved older rows and drop the
      // ones the server no longer has, so a deleted message cannot be brought back out of the cache
      if (spare.length) void supabase.from("messages").select("id").in("id", spare.map((m: any) => m.id)).then(({ data }) => {
        if (!data || openingId.current !== other.id) return;
        const live = new Set(data.map((r: any) => r.id));
        const gone = spare.filter((m: any) => !live.has(m.id)).map((m: any) => m.id);
        if (!gone.length) return;
        const dead = new Set(gone);
        setMessages((prev) => prev.filter((m) => !dead.has(m.id)));
        forgetChatMessages(convId, gone);
      });
      // Messages this person deleted for themselves on another device (works once the hidden_messages table exists)
      if (all.length) supabase.from("hidden_attachments").select("message_id, url").eq("user_id", me.id).in("message_id", all.map((x: any) => x.id)).then(({ data }) => {
        const serverKeys = new Set((data || []).map((r: any) => attKey(r.message_id, r.url)));
        const localKeys = readJson<string[]>("local", hiddenAttKey(me.id), []);
        const pruned = pruneConfirmedHiddenAtts(localKeys, all, serverKeys);
        if (pruned.length !== localKeys.length) writeJson("local", hiddenAttKey(me.id), pruned);
        setHiddenAtt(new Set([...pruned, ...serverKeys]));
      });
      if (all.length) supabase.from("hidden_messages").select("message_id").eq("user_id", me.id).in("message_id", all.map((x: any) => x.id)).then(({ data }) => {
        if (data?.length) {
          const ids = data.map((r: any) => r.message_id);
          setHidden((prev) => new Set([...prev, ...ids]));
          forgetChatMessages(convId, ids);
        }
      });
      // Deleted on this device but not yet synced: those rows must not come back out of the saved copy either
      const localHidden = loadHiddenLocal(me.id).filter((id) => all.some((x: any) => x.id === id));
      if (localHidden.length) forgetChatMessages(convId, localHidden);
      loadReactions();
      // Nothing below needs to hold up showing the messages
      supabase.from("chat_settings").upsert({ user_id: me.id, other_user_id: other.id, is_unread: false, is_deleted: false }, { onConflict: "user_id,other_user_id" }).then(() => {});
      markRead(convId, me.id);
    } catch (err) {
      console.error(err);
      openingId.current = null;
      setMessagesLoading(false);
      setSendError("Could not open this conversation.");
    }
  }, [supabase, loadReactions, markRead]);

  // Older messages load when you scroll near the top, and your place on screen is kept
  const loadOlder = useCallback(async () => {
    const convId = convRef.current;
    const oldest = messagesRef.current[0];
    if (!convId || !oldest || loadingOlder.current) return;
    loadingOlder.current = true;
    setLoadingOlderUi(true);
    try {
      const { data } = await supabase.from("messages").select("*").eq("conversation_id", convId).lt("created_at", oldest.created_at).order("created_at", { ascending: false }).limit(PAGE);
      if (convRef.current !== convId) return;
      const older = (data || []).slice().reverse();
      setHasMore((data || []).length === PAGE);
      if (older.length) {
        const el = scrollerRef.current;
        if (el) restoreScroll.current = { height: el.scrollHeight, top: el.scrollTop };
        setMessages((prev) => {
          const have = new Set(prev.map((m) => m.id));
          return [...older.filter((m) => !have.has(m.id)), ...prev];
        });
        const ids = older.map((m) => m.id);
        supabase.from("message_reactions").select("id, message_id, user_id, emoji").in("message_id", ids).then(({ data: r }) => {
          if (r) setReactions((prev) => [...prev.filter((x) => !ids.includes(x.message_id)), ...r]);
        });
        // Load hidden attachments for older messages so individual media deletion works
        if (user?.id) {
          supabase.from("hidden_attachments").select("message_id, url").eq("user_id", user.id).in("message_id", ids).then(({ data }) => {
            if (data?.length) setHiddenAtt((prev) => new Set([...prev, ...data.map((r: any) => attKey(r.message_id, r.url))]));
          });
        }
      }
    } finally {
      loadingOlder.current = false;
      setLoadingOlderUi(false);
    }
  }, [supabase, user]);

  useEffect(() => {
    setMounted(true);
    (async () => {
      // The session is read from the device, not from the server, so this no longer waits on the network
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return router.push("/login");
      setUser(user);
      setHidden(new Set(loadHiddenLocal(user.id)));
      // Everything loads side by side and shows up as it arrives
      fetchActiveChats(user.id);
      supabase.from("profiles").select("id, username, avatar_url").eq("id", user.id).maybeSingle().then(({ data }) => setMyProfile(data));
      getFollowingIds(supabase, user.id).then(setFollowingIds);
    })();
    return () => clearTimeout(chatsTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The full people list is only needed for the new message window
  const loadAllUsers = useCallback(async () => {
    if (usersLoaded.current || !user) return;
    usersLoaded.current = true;
    const { data } = await supabase.from("profiles").select("id, username, display_name, avatar_url, banner_url").neq("id", user.id);
    setAllUsers(data || []);
  }, [supabase, user]);

  // The room opens straight away on tap, the address bar catches up behind it
  const openChat = (other: any) => {
    window.history.pushState(null, "", `/chat?with=${other.id}`);
    pushed.current = true;
    setWithId(other.id);
    if (user) startConversation(other, user);
  };
  const closeChat = () => {
    flushPendingDeletes(false);
    setShowDetails(false);
    openingId.current = null;
    const finish = () => {
      setSelectedUser(null);
      setConversationId(null);
      setWithId(null);
      if (pushed.current) { pushed.current = false; window.history.back(); }
      else window.history.replaceState(null, "", "/chat");
    };
    // Let iOS drop the keyboard and report the full viewport before the room goes away. Closing straight away keeps the
    // short keyboard height on the chat list and lifts its bottom bar.
    const wasTyping = textFieldFocused();
    (document.activeElement as HTMLElement | null)?.blur();
    const vv = window.visualViewport;
    if (!wasTyping || !vv || Math.abs(vv.height - window.innerHeight) <= 1) { finish(); return; }
    let done = false;
    const settle = () => {
      if (done || Math.abs(vv.height - window.innerHeight) > 1) return;
      done = true;
      vv.removeEventListener("resize", settle);
      window.clearTimeout(timer);
      finish();
    };
    const timer = window.setTimeout(() => {
      if (done) return;
      done = true;
      vv.removeEventListener("resize", settle);
      finish();
    }, 350);
    vv.addEventListener("resize", settle);
  };

  // The address bar decides which conversation is open
  useEffect(() => {
    if (!user) return;
    if (!withId) { flushPendingDeletes(false); openingId.current = null; setSelectedUser(null); setConversationId(null); setShowDetails(false); return; }
    if (selectedUser?.id === withId) return;
    flushPendingDeletes(false);
    (async () => {
      let target = activeChatsRef.current.find((c: any) => c.user.id === withId)?.user || allUsers.find((p: any) => p.id === withId);
      if (!target) {
        const { data } = await supabase.from("profiles").select("*").eq("id", withId).maybeSingle();
        target = data;
      }
      if (target && target.id !== user.id) startConversation(target, user);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withId, user]);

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
        if (m.sender_id !== user.id) setLive((p) => { if (!(m.sender_id in p)) return p; const n = { ...p }; delete n[m.sender_id]; return n; });
        refreshChats(user.id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload: any) => {
        setMessages((prev) => prev.map((x) => (x.id === payload.new.id ? { ...x, ...payload.new } : x)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload: any) => {
        setMessages((prev) => prev.filter((x) => x.id !== payload.old.id));
        if (convRef.current) forgetChatMessages(convRef.current, [payload.old.id]);
        refreshChats(user.id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => { loadReactions(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, supabase, refreshChats, loadReactions, markRead]);

  // Other pages tell the chat list when a message arrives or is deleted
  useEffect(() => {
    if (!user) return;
    const on = () => refreshChats(user.id);
    window.addEventListener("parrel:chat-refresh", on);
    return () => window.removeEventListener("parrel:chat-refresh", on);
  }, [user, refreshChats]);

  // Typing and voice notes from anyone, shown on their row in the chat list for a few seconds
  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail as { from?: string; kind?: "typing" | "voice" } | undefined;
      const from = d?.from;
      if (!from || !d?.kind) return;
      const kind = d.kind;
      setLive((p) => (p[from] === kind ? p : { ...p, [from]: kind }));
      const old = timers.get(from);
      if (old) clearTimeout(old);
      timers.set(from, setTimeout(() => setLive((p) => { if (!(from in p)) return p; const n = { ...p }; delete n[from]; return n; }), 3000));
    };
    window.addEventListener("parrel:live", on);
    return () => { window.removeEventListener("parrel:live", on); timers.forEach(clearTimeout); };
  }, []);

  // ---------- Typing indicator and online status ----------
  useEffect(() => {
    if (!conversationId || !user || !selectedUser) return;
    const channel = supabase.channel(`room:${conversationId}`, { config: { presence: { key: user.id } } });
    channel
      .on("broadcast", { event: "voice" }, () => {
        setOtherTyping(true);
        setOtherVoice(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => { setOtherTyping(false); setOtherVoice(false); }, 3000);
      })
      .on("broadcast", { event: "typing" }, () => {
        setOtherVoice(false);
        setOtherTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setOtherTyping(false), 3000);
      })
      // The sender announces each message the moment it is saved, and sends the message itself along with the announcement.
      // It shows up here at once (only from the person you are chatting with, in this room). The saved row is still read back
      // from the database right after, so the real, allowed copy always replaces the announced one.
      .on("broadcast", { event: "msg" }, async ({ payload }: any) => {
        const id = payload?.id;
        if (!id || messagesRef.current.some((x) => x.id === id)) return;
        const early = payload?.row;
        // Accept messages from either party in the conversation
        if (early && early.id === id && early.conversation_id === convRef.current && [selectedUser.id, user.id].includes(early.sender_id)) {
          setMessages((prev) => (prev.some((x) => x.id === id) ? prev : [...prev, early]));
          markRead(early.conversation_id, user.id);
        }
        const { data: row } = await supabase.from("messages").select("*").eq("id", id).maybeSingle();
        if (!row || row.conversation_id !== convRef.current) {
          // The announced copy was not real: take it back out
          if (early) setMessages((prev) => prev.filter((x) => x.id !== id));
          return;
        }
        setMessages((prev) => (prev.some((x) => x.id === row.id) ? prev.map((x) => (x.id === row.id ? row : x)) : [...prev, row]));
        if (row.sender_id !== user.id) markRead(row.conversation_id, user.id);
      })
      .on("broadcast", { event: "del" }, ({ payload }: any) => {
        // Someone deleted for everyone: it disappears here at once. Undo brings it back, final removes it for good.
        const ids: string[] = payload?.ids || [];
        if (![selectedUser.id, user.id].includes(payload?.from) || ids.length === 0) return;
        if (payload.undo) { setPeerHidden((prev) => { const n = new Set(prev); ids.forEach((i) => n.delete(i)); return n; }); return; }
        setPeerHidden((prev) => new Set([...prev, ...ids]));
        if (payload.final) {
          setMessages((prev) => prev.filter((x) => !ids.includes(x.id)));
          if (convRef.current) forgetChatMessages(convRef.current, ids);
          window.dispatchEvent(new Event("parrel:chat-refresh"));
        }
      })
      .on("broadcast", { event: "att" }, ({ payload }: any) => {
        if (![selectedUser.id, user.id].includes(payload?.from) || !payload?.id) return;
        setMessages((prev) => prev.map((x) => (x.id === payload.id ? { ...x, attachments: Array.isArray(payload.attachments) ? payload.attachments : [] } : x)));
        refreshChats(user.id);
      })
      .on("presence", { event: "sync" }, () => setOtherOnline(Object.keys(channel.presenceState()).includes(selectedUser.id)))
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") await channel.track({ at: new Date().toISOString() });
      });
    roomChannel.current = channel;
    const inbox = supabase.channel(`inbox:${selectedUser.id}`);
    inbox.subscribe();
    inboxChannel.current = inbox;
    return () => { clearTimeout(typingTimer.current); supabase.removeChannel(channel); roomChannel.current = null; supabase.removeChannel(inbox); inboxChannel.current = null; setOtherOnline(false); };
  }, [conversationId, user, selectedUser, supabase, markRead]);

  // ---------- Scrolling ----------
  const lastId = messages[messages.length - 1]?.id;

  // Every room opens on the newest message. The list is held to the bottom until the person scrolls up themselves,
  // so photos, previews and fonts that finish loading afterwards can never push the latest message out of view.
  const contentRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const touched = useRef(false);
  const pin = useCallback(() => {
    const e = scrollerRef.current;
    if (!e) return;
    // Programmatic jumps must be instant: a smooth scroll in flight made the "am I at the bottom" check fail halfway
    e.style.scrollBehavior = "auto";
    e.scrollTop = e.scrollHeight;
  }, []);
  useLayoutEffect(() => {
    if (messagesLoading || !selectedUser) return;
    const el = scrollerRef.current;
    if (!el) return;
    stick.current = true;
    touched.current = false;
    pin();
    initialDone.current = true;
    nearBottom.current = true;
    // Until the person drags the list themselves, the newest message stays pinned in view while photos and previews load
    const mark = () => { touched.current = true; };
    el.addEventListener("touchstart", mark, { passive: true });
    el.addEventListener("wheel", mark, { passive: true });
    el.addEventListener("pointerdown", mark, { passive: true });
    const keep = () => { if (!touched.current || stick.current) pin(); };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(keep) : null;
    // Watch the scroller itself too: the keyboard shrinking the room must keep the newest message in view
    if (ro) { ro.observe(el); if (contentRef.current) ro.observe(contentRef.current); }
    const raf = requestAnimationFrame(() => { keep(); requestAnimationFrame(keep); });
    const timers = [30, 90, 200, 400, 700, 1200, 2000].map((ms) => setTimeout(keep, ms));
    return () => {
      ro?.disconnect(); cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      el.removeEventListener("touchstart", mark); el.removeEventListener("wheel", mark); el.removeEventListener("pointerdown", mark);
    };
  }, [messagesLoading, selectedUser?.id, pin]);

  const lastMsgId = messages[messages.length - 1]?.id;
  useLayoutEffect(() => {
    if (!selectedUser || messagesLoading) return;
    if (!touched.current || stick.current) pin();
  }, [lastMsgId, messages.length, selectedUser?.id, messagesLoading, pin]);

  // After older messages are added above, put the screen back exactly where it was
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const keep = restoreScroll.current;
    if (!el || !keep) return;
    el.scrollTop = el.scrollHeight - keep.height + keep.top;
    restoreScroll.current = null;
  }, [messages]);

  // A new message: follow it if you are at the bottom or sent it, otherwise count it on the jump button
  useEffect(() => {
    if (!lastId || !initialDone.current) return;
    const last = messagesRef.current[messagesRef.current.length - 1];
    const el = scrollerRef.current;
    if (!el || !last) return;
    if (last.sender_id === user?.id) el.scrollTop = el.scrollHeight;
    else if (nearBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else setMissed((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);
  // Media that is being sent appears at the bottom, so scroll to it
  useEffect(() => {
    const el = scrollerRef.current;
    if (el && outbox.length > 0) el.scrollTop = el.scrollHeight;
  }, [outbox.length]);
  useEffect(() => {
    const el = scrollerRef.current;
    if (otherTyping && el && nearBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [otherTyping]);

  // The jump button: a long way down skips most of the distance at once and glides the rest, then settles on the true bottom
  const jumpToBottom = () => {
    haptic(6);
    const el = scrollerRef.current;
    if (!el) return;
    nearBottom.current = true;
    setMissed(0);
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distance > el.clientHeight * 2) el.scrollTop = el.scrollHeight - el.clientHeight * 1.5;
    requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }));
    setTimeout(() => { if (el.scrollHeight - el.scrollTop - el.clientHeight > 2) el.scrollTo({ top: el.scrollHeight }); }, 450);
  };
  const onScrollMessages = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottom.current = dist < NEAR;
    if (touched.current || dist < 40) stick.current = dist < 40;
    // Two thresholds so the button does not flicker on and off at the edge
    setShowJump((on) => (on ? dist > NEAR : dist > SHOW_JUMP));
    if (dist < NEAR) setMissed((n) => (n ? 0 : n));
    if (el.scrollTop < 160 && hasMoreRef.current && !loadingOlder.current && initialDone.current) loadOlder();
  };

  // Tapping outside a small menu closes it (and only closes it)
  useOutsideDismiss(!!quickMenu, (t) => !!t.closest?.("[data-quick-menu]"), () => setQuickMenu(null));

  useEffect(() => {
    if (!showDetails) return;
    const handler = (e: MouseEvent) => {
      if (isPhone()) return;
      const t = e.target as Element;
      if (!t.closest?.("[data-details-panel]") && !t.closest?.("[data-details-trigger]") && !t.closest?.("[data-msg-popup]") && !t.closest?.("[data-viewer]") && !t.closest?.("[data-overlay]")) setShowDetails(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showDetails]);

  // ---------- Actions ----------
  const postMessage = async (content: string, extra?: { attachments?: Attachment[]; view_mode?: ViewMode; timer_seconds?: number | null; outboxId?: string }) => {
    if (!conversationId || !user) return;
    setSendError("");
    const id = crypto.randomUUID();
    const fields = extra?.attachments ? { attachments: extra.attachments, view_mode: extra.view_mode || "keep", timer_seconds: extra.timer_seconds ?? null } : {};
    const row = { id, conversation_id: conversationId, sender_id: user.id, content, reply_to_id: replyTo?.id ?? null, is_read: false, created_at: new Date().toISOString(), ...fields };
    // The upload bubble leaves in the same render that the real message arrives, so the two are never on screen together
    setMessages((prev) => [...prev, row]);
    if (extra?.outboxId) setOutbox((list) => list.filter((o) => o.id !== extra.outboxId));
    setReplyTo(null);
    haptic(8);
    const { error } = await supabase.from("messages").insert({ id, conversation_id: conversationId, sender_id: user.id, content, reply_to_id: row.reply_to_id, ...fields });
    if (error) {
      console.error(error);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      const kind = error.message.includes("CHAT_BANNED_RECIPIENT") ? null : error.message.includes("CHAT_BANNED") ? "ban" : error.message.includes("not allowed on Parrel") ? "words" : null;
      if (kind) {
        setRefused((r) => [...r, { id, text: content, kind, conversationId }]);
        setSendError("");
        return false;
      }
      setSendError(error.message.includes("CHAT_BANNED_RECIPIENT") ? "This person cannot receive messages right now." : error.message.includes("attachments") || error.message.includes("view_mode") ? "Run the latest SQL (070) to send media, voice notes and files." : "Message not sent. Please try again.");
      return false;
    }
    roomChannel.current?.send({ type: "broadcast", event: "msg", payload: { id, row } });
    inboxChannel.current?.send({ type: "broadcast", event: "msg", payload: { from: user.id } });
    refreshChats(user.id);
    return true;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (pending.length > 0) {
      const files = pending;
      setPending([]);
      setNewMessage("");
      setShowEmoji(false);
      await sendFiles(files, text, pendingMode, pendingSeconds, undefined, pendingHd);
      setPendingMode("keep");
      setPendingHd(false);
      return;
    }
    if (!text) return;
    setNewMessage("");
    setShowEmoji(false);
    const ok = await postMessage(text);
    if (ok === false) setNewMessage(text);
  };

  // Photos, videos and files, uploaded together and sent as one message. The message shows in the chat right away with its progress.
  const runOutbox = async (item: OutboxItem & { mode: ViewMode; seconds: number; done: (Attachment | null)[]; conversationId: string; hd?: boolean }) => {
    if (!user) return;
    const patch = (fn: (o: typeof item) => typeof item) => setOutbox((list) => list.map((o) => (o.id === item.id ? fn(o) : o)));
    patch((o) => ({ ...o, status: "sending", error: undefined }));
    try {
      const done = [...item.done];
      for (let i = 0; i < item.files.length; i++) {
        if (cancelledOutbox.current.has(item.id)) return;
        if (done[i]) continue; // already uploaded on an earlier try
        const f = item.files[i];
        const url = await uploadMedia(supabase, user.id, f, "chat", (p) => patch((o) => ({ ...o, progress: o.progress.map((x, idx) => (idx === i ? p : x)) })), { hd: item.hd });
        const fileKind = kindFromFile(f, f.name);
        const dims = item.voiceSeconds === undefined && (fileKind === "image" || fileKind === "video") ? (item.meta?.[i] || await measureFile(f, fileKind)) : null;
        // The sent message shows the same picture straight away instead of flashing empty while the uploaded copy loads
        if (item.voiceSeconds === undefined && (fileKind === "image" || fileKind === "video")) await Promise.race([rememberPreview(url, f, fileKind), new Promise((r) => setTimeout(r, 700))]);
        done[i] = item.voiceSeconds !== undefined ? { url, kind: "audio", mime: f.type, duration: item.voiceSeconds } as Attachment : { url, kind: fileKind, name: f.name, size: f.size, mime: f.type, ...(dims ? { width: dims.width, height: dims.height } : {}) };
        patch((o) => ({ ...o, done: [...done] }));
      }
      if (cancelledOutbox.current.has(item.id)) return;
      const atts = done as Attachment[];
      const mediaOnly = atts.every((a) => a.kind === "image" || a.kind === "video");
      const secret = mediaOnly && item.mode !== "keep";
      const ok = await postMessage(item.caption, { attachments: atts, view_mode: secret ? item.mode : "keep", timer_seconds: secret && item.mode === "timer" ? item.seconds : null, outboxId: item.id });
      if (ok === false) {
        // It was taken off the list when the message appeared, so put it back as a failed upload with Retry
        setOutbox((list) => (list.some((o) => o.id === item.id) ? list : [...list, { ...item, done, status: "failed" as const, error: "Not sent" }]));
        throw new Error("Not sent");
      }
      setOutbox((list) => list.filter((o) => o.id !== item.id));
    } catch (err: any) {
      console.error(err);
      if (cancelledOutbox.current.has(item.id)) return;
      patch((o) => ({ ...o, status: "failed", error: /Videos must be under/.test(err?.message || "") ? err.message : "Not sent" }));
    }
  };

  const sendFiles = async (files: File[], caption: string, mode: ViewMode, seconds: number, voiceSeconds?: number, hd = false) => {
    if (!user || !conversationId) return;
    // Read the real size of every photo and video first (a few milliseconds) so the bubble is drawn once, in its final shape
    const meta = voiceSeconds === undefined
      ? await Promise.all(files.map((f) => { const k = kindFromFile(f, f.name); return k === "image" || k === "video" ? measureFile(f, k) : Promise.resolve(null); }))
      : undefined;
    const item = { id: crypto.randomUUID(), files, caption, progress: files.map(() => 0), status: "sending" as const, mode, seconds, done: files.map(() => null), conversationId, voiceSeconds, hd, meta };
    setOutbox((list) => [...list, item]);
    void runOutbox(item);
  };
  const retryOutbox = (id: string) => { const item = outbox.find((o) => o.id === id); if (item) { cancelledOutbox.current.delete(id); void runOutbox(item); } };
  const removeOutbox = (id: string) => { cancelledOutbox.current.add(id); setOutbox((list) => list.filter((o) => o.id !== id)); };

  const addFiles = (picked: File[]) => {
    if (picked.length) setPending((prev) => [...prev, ...picked].slice(0, 10));
  };

  // A voice note shows in the chat straight away with its progress, and can be retried if it does not go through
  const sendVoice = async (blob: Blob, seconds: number) => {
    setRecordingVoice(false);
    if (!user) return;
    await sendFiles([blobToFile(blob, "voice-note")], "", "keep", 0, seconds);
  };

  const sendCaptured = async (r: { blob: Blob; mode: ViewMode; seconds: number }) => {
    const hd = capHd;
    setCaptured(null);
    if (!user) return;
    await sendFiles([blobToFile(r.blob, "capture")], "", r.mode, r.seconds, undefined, hd);
  };
  // A new capture starts from the defaults: kept in chat, no HD
  useEffect(() => { if (!captured) { setCapMode("keep"); setCapSeconds(5); setCapHd(false); } }, [captured]);
  // The editor needs a File that stays the same between renders
  const capturedFile = useMemo(() => {
    if (!captured || captured.kind !== "image") return null;
    return captured.blob instanceof File ? captured.blob : new File([captured.blob], "capture.jpg", { type: captured.blob.type || "image/jpeg" });
  }, [captured]);
  const captureFooter = captured ? (
    <>
      <button onClick={() => { setCaptured(null); setCameraOpen(true); }} aria-label="Retake" className="h-12 px-4 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 text-white text-sm font-semibold inline-flex items-center gap-2 press shrink-0">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>Retake
      </button>
      <ViewModePicker mode={capMode} seconds={capSeconds} allowTimer={captured.kind === "image"} onChange={(m, sec) => { setCapMode(m); setCapSeconds(sec); }} dark floating />
    </>
  ) : null;

  // Opening view once or timer media: it is marked opened first, so it cannot be opened again
  const openSecret = async (m: any) => {
    if (m.opened_at || !m.attachments?.length) return;
    const openedAt = new Date().toISOString();
    const { error } = await supabase.from("messages").update({ opened_at: openedAt }).eq("id", m.id);
    if (error) { console.error(error); setSendError("Run the latest SQL (070) to open view once media."); return; }
    haptic(12);
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, opened_at: openedAt } : x)));
    setViewer({ items: m.attachments, start: 0, mode: m.view_mode, timerSeconds: m.timer_seconds });
  };

  useEffect(() => {
    if (!recordingVoice) return;
    const ping = () => {
      inboxChannel.current?.send({ type: "broadcast", event: "voice", payload: { from: user?.id } });
      roomChannel.current?.send({ type: "broadcast", event: "voice", payload: {} });
    };
    ping();
    const early = setTimeout(ping, 800);
    const t = setInterval(ping, 2000);
    return () => { clearTimeout(early); clearInterval(t); };
  }, [recordingVoice, user]);
  const onTyping = (value: string) => {
    setNewMessage(value);
    if (Date.now() - lastTypingSent.current > 2000) {
      lastTypingSent.current = Date.now();
      roomChannel.current?.send({ type: "broadcast", event: "typing", payload: {} });
      inboxChannel.current?.send({ type: "broadcast", event: "typing", payload: { from: user?.id } });
    }
  };

  // Keeps the latest messages of the open chat on this device
  useEffect(() => {
    if (!conversationId || messages.length === 0) return;
    const t = setTimeout(() => cacheChatMessages(conversationId, messages.filter((m) => !hidden.has(m.id) && !peerHidden.has(m.id)).filter((m) => !String(m.id).startsWith("temp"))), 800);
    return () => clearTimeout(t);
  }, [conversationId, messages, hidden, peerHidden]);

  // ---------- Selecting several messages ----------
  const startMessageSelect = (id: string) => { haptic(10); setSelectingMsgs(true); setSelectedMsgs(new Set([id])); };
  const toggleMessageSelect = (id: string) => {
    haptic(5);
    setSelectedMsgs((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      if (n.size === 0) setSelectingMsgs(false);
      return n;
    });
  };
  const stopMessageSelect = () => { setSelectingMsgs(false); setSelectedMsgs(new Set()); };
  useEffect(() => { setSelectingMsgs(false); setSelectedMsgs(new Set()); }, [conversationId]);

  // ---------- Deleting ----------
  // A deleted message disappears at once and the toast offers Undo for five seconds before it is really removed.
  const removeMessages = (list: any[], scope: "me" | "everyone") => {
    if (!user || list.length === 0) return;
    setSelectingMsgs(false);
    setSelectedMsgs(new Set());
    const ids = list.map((m) => m.id);
    const key = `${scope}:${ids.join(",")}`;
    setHidden((prev) => new Set([...prev, ...ids]));
    const conv = convRef.current ?? conversationId;
    if (conv) forgetChatMessages(conv, ids);
    haptic(10);
    if (scope === "me") saveHiddenLocal(user.id, ids);
    const tell = (extra: object) => { if (scope === "everyone") roomChannel.current?.send({ type: "broadcast", event: "del", payload: { ids, from: user.id, ...extra } }); };
    tell({});

    const commit = async () => {
      pendingDeletes.current.delete(key);
      if (scope === "everyone") {
        const { error } = await supabase.from("messages").delete().in("id", ids).eq("sender_id", user.id);
        if (error) {
          console.error(error);
          setHidden((prev) => { const n = new Set(prev); ids.forEach((i) => n.delete(i)); return n; });
          setSendError("Could not delete. Please try again.");
          return;
        }
        setMessages((prev) => prev.filter((x) => !ids.includes(x.id)));
        tell({ final: true });
        inboxChannel.current?.send({ type: "broadcast", event: "del", payload: { from: user.id } });
        refreshChats(user.id);
      } else {
        supabase.from("hidden_messages").upsert(ids.map((id) => ({ user_id: user.id, message_id: id }))).then(() => {});
      }
    };
    const timer = setTimeout(commit, 5000);
    pendingDeletes.current.set(key, { timer, commit });
    setToast({
      text: ids.length > 1 ? `${ids.length} messages deleted` : "Message deleted",
      undo: () => {
        clearTimeout(timer);
        pendingDeletes.current.delete(key);
        setHidden((prev) => { const n = new Set(prev); ids.forEach((i) => n.delete(i)); return n; });
        if (scope === "me") removeHiddenLocal(user.id, ids);
        tell({ undo: true });
        setToast(null);
      },
    });
  };
  // Deleting one photo or video leaves the rest of the message alone
  const removeAttachment = (m: any, url: string, scope: "me" | "everyone") => {
    if (!user) return;
    const k = attKey(m.id, url);
    const key = `att:${scope}:${k}`;
    const existing = pendingDeletes.current.get(key);
    if (existing) clearTimeout(existing.timer);
    haptic(10);
    setHiddenAtt((prev) => new Set([...prev, k]));
    const addLocalKey = () => {
      const all = readJson<string[]>("local", hiddenAttKey(user.id), []);
      writeJson("local", hiddenAttKey(user.id), Array.from(new Set([...all, k])).slice(-2000));
    };
    const dropLocalKey = () => {
      writeJson("local", hiddenAttKey(user.id), readJson<string[]>("local", hiddenAttKey(user.id), []).filter((x) => x !== k));
    };
    // Keep pending keys in localStorage for both scopes so a fast reload never flashes deleted media back.
    addLocalKey();
    const prevChats = activeChatsRef.current;
    setActiveChats((chats) => {
      const next = chats.map((c) => {
        if (c.lastMessage?.id !== m.id || !Array.isArray(c.lastMessage?.attachments)) return c;
        const left = c.lastMessage.attachments.filter((a: any) => a?.url !== url);
        return { ...c, lastMessage: { ...c.lastMessage, attachments: left } };
      });
      cacheChatList(next);
      return next;
    });
    const unhide = () => {
      setHiddenAtt((prev) => { const n = new Set(prev); n.delete(k); return n; });
      dropLocalKey();
    };
    const runCommit = async (keepalive = false) => {
      pendingDeletes.current.delete(key);
      try {
        const res = await fetch("/api/chat/attachment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId: m.id, url, scope }),
          keepalive,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) throw new Error(data?.error || "Could not delete item.");
        if (scope === "me") {
          refreshChats(user.id);
          return;
        }
        if (data.deletedMessage) {
          setMessages((prev) => prev.filter((x) => x.id !== m.id));
          const conv = convRef.current ?? conversationId;
          if (conv) forgetChatMessages(conv, [m.id]);
          roomChannel.current?.send({ type: "broadcast", event: "del", payload: { ids: [m.id], from: user.id, final: true } });
        } else {
          const nextAtts = Array.isArray(data.attachments) ? data.attachments : [];
          setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, attachments: nextAtts } : x)));
          roomChannel.current?.send({ type: "broadcast", event: "att", payload: { id: m.id, attachments: nextAtts, from: user.id } });
        }
        unhide();
        refreshChats(user.id);
      } catch (err) {
        console.error(err);
        if (!keepalive) {
          unhide();
          setActiveChats(prevChats);
          cacheChatList(prevChats);
          setSendError("Could not delete. Please try again.");
        }
      }
    };
    const commit = (keepalive = false) => {
      if (keepalive) return runCommit(true);
      const prev = attCommitQueue.current.get(m.id) || Promise.resolve();
      const next = prev.then(() => runCommit(false), () => runCommit(false));
      attCommitQueue.current.set(m.id, next);
      return next;
    };
    const timer = setTimeout(() => void commit(false), 5000);
    pendingDeletes.current.set(key, { timer, commit });
    setToast({
      text: "Deleted",
      undo: () => {
        clearTimeout(timer);
        pendingDeletes.current.delete(key);
        unhide();
        setActiveChats(prevChats);
        cacheChatList(prevChats);
        setToast(null);
      },
    });
  };
  useEffect(() => {
    if (!user) return;
    setHiddenAtt(new Set(readJson<string[]>("local", hiddenAttKey(user.id), [])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  // From the viewer: one item of a many-item message asks first, a single item deletes the message as before
  const askDeleteItem = (id: string, item?: { url: string }) => {
    const m = messageById(id);
    if (!m) return;
    if (item && canDeleteSingleAttachment(m.attachments, m.content, m.id, hiddenAtt)) setDeleteAtt({ m, url: item.url });
    else setDeleteAsk([m]);
  };
  // Leaving the page finishes any delete that is still waiting
  useEffect(() => {
    const flush = () => flushPendingDeletes(true);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [flushPendingDeletes]);

  // Jumps to a message in the chat and flashes it, loading older messages first when it is far back
  const goToMessage = async (id: string) => {
    setShowDetails(false);
    setViewer(null);
    setFileView(null);
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, i === 0 ? 80 : 160));
      const el = document.getElementById(`msg-${id}`);
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.add("msg-flash");
        setTimeout(() => el.classList.remove("msg-flash"), 1800);
        return;
      }
      if (!hasMoreRef.current) break;
      await loadOlder();
    }
    setToast({ text: "That message is no longer in this chat." });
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
        // Shows at once; the real row replaces this one when the server answers
        setReactions((prev) => [...prev, { id: `tmp-${Date.now()}`, message_id: m.id, user_id: user.id, emoji, created_at: new Date().toISOString() }]);
        const { error } = await supabase.from("message_reactions").insert({ message_id: m.id, user_id: user.id, emoji });
        if (error) throw error;
        loadReactions();
      }
    } catch (err) {
      console.error(err);
      loadReactions();
    }
  };

  // One request instead of a read then a write
  const saveChatSetting = async (otherId: string, updates: Record<string, boolean>) => {
    const { error } = await supabase.from("chat_settings").upsert({ user_id: user.id, other_user_id: otherId, ...updates }, { onConflict: "user_id,other_user_id" });
    if (error) throw error;
  };

  const sortChats = (list: any[]) => list.slice().sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const ta = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
    const tb = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
    return tb - ta;
  });

  // The screen changes the moment you tap. The server is told in the background and the change is undone only if it fails.
  const handleQuickAction = (action: "read" | "unread" | "pin" | "mute" | "delete", chat: any) => {
    const updates: Record<string, boolean> = {};
    const local: Record<string, any> = {};
    if (action === "read") { updates.is_unread = false; local.isUnread = false; local.unreadCount = 0; }
    if (action === "mute") { updates.is_muted = !chat.isMuted; local.isMuted = !chat.isMuted; }
    if (action === "pin") { updates.is_pinned = !chat.isPinned; local.isPinned = !chat.isPinned; }
    if (action === "unread") { updates.is_unread = true; local.isUnread = true; }
    const before = activeChatsRef.current;
    haptic(8);
    setQuickMenu(null);
    let next: any[];
    if (action === "delete") next = before.filter((c) => c.user.id !== chat.user.id);
    else next = sortChats(before.map((c) => (c.user.id === chat.user.id ? { ...c, ...local } : c)));
    setActiveChats(next);
    cacheChatList(next);
    if (action === "delete") { updates.is_deleted = true; forgetChatMessages(chat.conversationId); if (selectedUser?.id === chat.user.id) closeChat(); }
    (async () => {
      try {
        if (action === "read") await supabase.from("messages").update({ is_read: true }).eq("conversation_id", chat.conversationId).neq("sender_id", user.id).eq("is_read", false);
        await saveChatSetting(chat.user.id, updates);
      } catch (err) {
        console.error(err);
        setActiveChats(before);
        cacheChatList(before);
        setSendError("Could not update that chat. Please try again.");
      }
    })();
  };

  // Details page: share, report and block the person in this chat
  const shareDetailsPerson = async () => {
    if (!selectedUser) return;
    const url = `${window.location.origin}/user/${selectedUser.username}`;
    if ((await shareNative({ url, title: `@${selectedUser.username} on Parrel` })) !== "unsupported") return;
    try { await navigator.clipboard.writeText(url); setToast({ text: "Profile link copied." }); } catch { setToast({ text: "Could not copy the link." }); }
  };
  const reportDetailsPerson = async (reason: string) => {
    if (!selectedUser || !user) return;
    const { error } = await supabase.from("user_reports").insert({ reporter_id: user.id, reported_user_id: selectedUser.id, reason });
    setToast({ text: error ? "Could not send the report." : "Thanks. Our team will review this account." });
  };
  const blockDetailsPerson = async () => {
    if (!selectedUser) return;
    const name = selectedUser.username;
    const { error } = await supabase.rpc("block_user", { p_target: selectedUser.id });
    if (error) { setToast({ text: error.message }); return; }
    haptic(12);
    forgetPerson(selectedUser.id);
    closeChat();
    setToast({ text: `Blocked @${name}` });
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
  // Messages this person deleted for themselves are left out everywhere
  const visible = useMemo(() => {
    const out: any[] = [];
    for (const m of messages) {
      if (hidden.has(m.id) || peerHidden.has(m.id)) continue;
      if (m.attachments?.length && hiddenAtt.size) {
        const left = m.attachments.filter((a: any) => !hiddenAtt.has(`${m.id}|${a.url}`));
        if (left.length === m.attachments.length) { out.push(m); continue; }
        if (left.length === 0 && !(m.content || "").trim()) continue;
        out.push({ ...m, attachments: left });
      } else out.push(m);
    }
    return out;
  }, [messages, hidden, peerHidden, hiddenAtt]);
  const personName = (id: string) => (user && id === user.id ? "You" : selectedUser?.display_name || selectedUser?.username || "Contact");
  const metaFor = (m: any) => ({ messageId: m.id, senderName: personName(m.sender_id), at: m.created_at, mine: !!user && m.sender_id === user.id });
  // Every photo and video in the chat, oldest first, so the viewer can move through all of them
  const buildMediaList = (): Attachment[] => {
    const out: Attachment[] = [];
    for (const m of visible) {
      if (m.attachments?.length) {
        if (m.view_mode && m.view_mode !== "keep") continue;
        m.attachments.forEach((a: any) => {
          if (a.kind === "image" || a.kind === "video") {
            if (hiddenAtt.has(`${m.id}|${a.url}`)) { /* skip deleted attachment */ }
            else out.push({ ...a, meta: metaFor(m) });
          }
        });
      } else {
        const { kind } = classifyMessage(m.content || "");
        if (kind === "image" || kind === "video") {
          const url = m.content || "";
          if (!hiddenAtt.has(`${m.id}|${url}`)) out.push({ url, kind, meta: metaFor(m) });
        }
      }
    }
    return out;
  };
  const openBubbleMedia = (m: any, items: Attachment[], i: number) => {
    const list = buildMediaList();
    const url = items[i]?.url;
    const idx = list.findIndex((x) => x.url === url && x.meta?.messageId === m.id);
    if (idx >= 0) setViewer({ items: list, start: idx, mode: "keep" });
    else setViewer({ items, start: i, mode: "keep" });
  };
  const openPostViewer = useCallback(async (postId: string) => {
    const { data: row } = await supabase.from("posts").select("*, profiles ( display_name, username, avatar_url )").eq("id", postId).maybeSingle();
    if (!row) return;
    const [hydrated] = await hydratePosts(supabase, [row]);
    registerPost(toFeedPost(hydrated));
    setPostViewer({ id: postId });
  }, [supabase]);
  const messageById = (id?: string) => messages.find((x) => x.id === id);

  // Always-current handlers behind one stable reference, so message bubbles can skip redrawing
  const H = useRef<any>({});
  H.current = { react, setReplyTo, setForwardMsg, setDeleteAsk, openBubbleMedia, openPostViewer, setFileView, metaFor, openSecret, startMessageSelect, toggleMessageSelect };

  // The message list is rebuilt only when messages or reactions change, so typing in the box never redraws the history
  const messageList = useMemo(() => {
    if (!user) return null;
    const byId = new Map<string, any>(visible.map((m) => [m.id, m]));
    const lastMine = [...visible].reverse().find((m) => m.sender_id === user.id)?.id;
    const reactionsByMessage = new Map<string, any[]>();
    reactions.forEach((r) => { const list = reactionsByMessage.get(r.message_id); if (list) list.push(r); else reactionsByMessage.set(r.message_id, [r]); });
    const groups: [string, any[]][] = [];
    visible.forEach((m) => {
      const label = formatDate(m.created_at);
      const last = groups[groups.length - 1];
      if (last && last[0] === label) last[1].push(m); else groups.push([label, [m]]);
    });
    return groups.map(([date, msgs]) => (
      <div key={date} className="space-y-1.5">
        <div className="flex justify-center my-3"><span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-[#0A084B] px-3 py-1 rounded-full uppercase tracking-wider">{date}</span></div>
        {msgs.map((m: any) => (
          <MessageBubble
            key={m.id}
            message={m}
            isMe={m.sender_id === user.id}
            myId={user.id}
            replyTo={m.reply_to_id ? byId.get(m.reply_to_id) : null}
            reactions={reactionsByMessage.get(m.id) || EMPTY_REACTIONS}
            isLastMine={m.id === lastMine}
            onReact={(emoji) => H.current.react(m, emoji)}
            onReply={() => H.current.setReplyTo(m)}
            onForward={() => H.current.setForwardMsg(m)}
            onDelete={() => H.current.setDeleteAsk([m])}
            onOpenMedia={(items, i) => H.current.openBubbleMedia(m, items, i)}
            onOpenPost={(postId) => H.current.openPostViewer(postId)}
            onOpenFile={(f) => H.current.setFileView({ ...f, meta: H.current.metaFor(m) })}
            onOpenSecret={() => H.current.openSecret(m)}
            selectionMode={selectingMsgs}
            selected={selectedMsgs.has(m.id)}
            onStartSelect={() => H.current.startMessageSelect(m.id)}
            onSelectToggle={() => H.current.toggleMessageSelect(m.id)}
          />
        ))}
      </div>
    ));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reactions, user, selectedUser, selectingMsgs, selectedMsgs]);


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

  if (!mounted || !user) return <LoadingGate><ChatPageSkeleton /></LoadingGate>;

  const selectedChat = selectedUser ? activeChats.find((c) => c.user.id === selectedUser.id) : null;
  const selectedMessages = visible.filter((m) => selectedMsgs.has(m.id));
  const selectedStory = selectedUser ? latestStoryFor(selectedUser.id) : null;
  const filteredChats = activeChats.filter((c) => c.user.username?.toLowerCase().includes(searchQuery.toLowerCase()));
  const sharedPhotos = messages.filter((m) => classifyMessage(m.content).kind === "image").slice(-9).reverse();

  return (
    <div className="vv-fixed overflow-hidden flex flex-col md:flex-row bg-[var(--app-bg)] text-gray-900 dark:text-gray-100 transition-colors">
      <div className={selectedUser ? "max-md:hidden md:contents" : "contents"}><Navbar hideBottom={!!selectedUser} /></div>

      <div className={`flex-1 min-h-0 min-w-0 flex ${selectedUser ? "overflow-hidden" : "md:overflow-hidden chat-list-pad"}`}>
        {/* ===== Conversation list ===== */}
        <div className={`w-full md:w-[300px] md:max-w-[300px] lg:w-[340px] lg:max-w-[340px] xl:w-[380px] xl:max-w-[380px] shrink-0 min-h-0 bg-[var(--app-bg)] border-r border-gray-200 dark:border-gray-800 flex-col max-md:overflow-y-auto max-md:overscroll-contain max-md:no-scrollbar ${selectedUser ? "hidden md:flex" : "flex"}`}>
          <div className="p-4 flex items-center justify-between max-md:hidden">
            <h2 className="text-xl font-bold truncate">Messages</h2>
            <button onClick={() => { setShowNewMessageModal(true); loadAllUsers(); }} aria-label="New message" className="p-2 rounded-full text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 transition-all">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </button>
          </div>

          {/* Friend stories, only above the conversation list */}
          <div className="px-4 pb-3 max-md:pt-3 flex gap-4 overflow-x-auto overflow-y-hidden no-scrollbar shrink-0">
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

          <div className="px-4 pb-3 border-b border-gray-100 dark:border-gray-800 shrink-0 flex items-center gap-2">
            <input type="text" placeholder="Search chats" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="flex-1 min-w-0 bg-black/[0.05] dark:bg-[#0A084B] border border-transparent rounded-full px-4 h-10 text-[16px] focus:bg-white dark:focus:bg-black focus:border-gray-200 dark:focus:border-gray-700 outline-none transition-all" />
            <button onClick={() => { haptic(8); setShowNewMessageModal(true); loadAllUsers(); }} aria-label="New message" className="md:hidden ui-btn-ghost w-10 h-10 !p-0 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </button>
          </div>

          <div className="flex-1 min-h-0 max-md:flex-none md:overflow-y-auto overflow-x-hidden no-scrollbar pb-24">
            {!chatsLoaded && <LoadingGate delay={150}><ChatListSkeleton /></LoadingGate>}
            {chatsLoaded && filteredChats.length === 0 && <p className="text-center text-gray-500 text-sm py-10">No conversations yet.</p>}
            {filteredChats.map((chat) => {
              const story = latestStoryFor(chat.user.id);
              const unread = chat.unreadCount > 0 || chat.isUnread;
              return (
                <LongPressArea key={chat.conversationId} onClick={() => openChat(chat.user)} onLongPress={() => setChatSheet(chat)} className={`relative flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-[#0A084B] transition-colors ${selectedUser?.id === chat.user.id ? "bg-gray-50 dark:bg-[#0A084B]" : ""}`}>
                  <span className="relative shrink-0">
                    <Avatar url={story ? story.media_url : chat.user.avatar_url} name={chat.user.username} size={52} ring={!!story} userId={chat.user.id} username={chat.user.username} />
                    {onlineUsers.has(chat.user.id) && <span aria-label="Active now" className="absolute bottom-0 right-0 w-[15px] h-[15px] rounded-full bg-emerald-500 border-[3px] border-[var(--app-bg)] pointer-events-none" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`truncate ${unread ? "font-bold" : "font-medium"}`}>{chat.user.display_name || chat.user.username}</p>
                      {chat.isPinned && <span className="text-[10px] text-gray-400">PINNED</span>}
                      {chat.isMuted && <span className="text-[10px] text-gray-400">MUTED</span>}
                      {chat.lastMessage && <span className="ml-auto text-[11px] text-gray-400 shrink-0">{formatTime(chat.lastMessage.created_at)}</span>}
                    </div>
                    {live[chat.user.id] ? (
                      <p className="text-sm h-5 flex items-center text-gray-500"><LiveDots voice={live[chat.user.id] === "voice"} /></p>
                    ) : (
                    <p className={`text-sm truncate ${unread ? "text-black dark:text-white font-semibold" : "text-gray-500 dark:text-gray-400"}`}>
                      {chat.lastMessage ? `${chat.lastMessage.sender_id === user.id ? "You: " : ""}${previewMessage(chat.lastMessage)}` : "Start a conversation"}
                    </p>
                    )}
                  </div>
                  {chat.unreadCount > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-blue-500 text-white text-[11px] font-bold flex items-center justify-center">{chat.unreadCount > 9 ? "9+" : chat.unreadCount}</span>}
                  {chat.unreadCount === 0 && chat.isUnread && <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />}

                  <div data-quick-menu className="relative shrink-0 max-md:hidden" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => setQuickMenu(quickMenu === chat.user.id ? null : chat.user.id)} aria-label="Chat options" className="p-2 text-gray-400 hover:text-black dark:hover:text-white">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
                    </button>
                    {quickMenu === chat.user.id && (
                      <div className={`absolute right-0 top-full w-[272px] ${MENU_CARD} z-50 anim-pop`}>
                        {unread
                          ? <PopRow label="Mark as read" hint="Clears the unread count and the dot" onClick={() => handleQuickAction("read", chat)} />
                          : <PopRow label="Mark as unread" hint="Shows a dot until you open it" onClick={() => handleQuickAction("unread", chat)} />}
                        <PopRow label={chat.isPinned ? "Unpin" : "Pin"} hint={chat.isPinned ? "It will go back to its place in the list" : "Keeps this chat at the top of your list"} onClick={() => handleQuickAction("pin", chat)} />
                        <PopRow label={chat.isMuted ? "Unmute" : "Mute"} hint={chat.isMuted ? "Get alerts from this chat again" : "Stop alerts from this chat"} onClick={() => handleQuickAction("mute", chat)} />
                        <PopRow label="Delete chat" danger onClick={() => setChatDeleteAsk(chat)} />
                      </div>
                    )}
                  </div>
                </LongPressArea>
              );
            })}
          </div>
        </div>

        {chatSheet && (
          <ActionOverlay
            align="left"
            onClose={() => setChatSheet(null)}
            preview={
              <div className="touch-nosel w-[88vw] max-w-[420px] rounded-3xl glass-strong border border-[var(--glass-line)] p-3 flex items-center gap-3">
                <Avatar url={chatSheet.user.avatar_url} name={chatSheet.user.username} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold truncate">{chatSheet.user.username}</p>
                  <p className="text-sm text-gray-500 truncate">{chatSheet.lastMessage ? `${chatSheet.lastMessage.sender_id === user.id ? "You: " : ""}${previewMessage(chatSheet.lastMessage)}` : "Start a conversation"}</p>
                </div>
              </div>
            }
            actions={[
              (chatSheet.unreadCount > 0 || chatSheet.isUnread)
                ? { label: "Mark as read", hint: "Clears the unread count and the dot", icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", onClick: () => { const c = chatSheet; setChatSheet(null); handleQuickAction("read", c); } }
                : { label: "Mark as unread", icon: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", onClick: () => { const c = chatSheet; setChatSheet(null); handleQuickAction("unread", c); } },
              { label: chatSheet.isPinned ? "Unpin" : "Pin", icon: chatSheet.isPinned ? PIN_OFF : PIN_ICON, onClick: () => { const c = chatSheet; setChatSheet(null); handleQuickAction("pin", c); } },
              { label: chatSheet.isMuted ? "Unmute" : "Mute", icon: chatSheet.isMuted ? BELL_ON : BELL_OFF, onClick: () => { const c = chatSheet; setChatSheet(null); handleQuickAction("mute", c); } },
              { label: "Delete chat", danger: true, icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => { const c = chatSheet; setChatSheet(null); setChatDeleteAsk(c); } },
            ]}
          />
        )}

        {/* ===== Chat room ===== */}
        <div className={`relative flex-1 min-w-0 min-h-0 flex-col bg-[var(--app-bg)] ${selectedUser ? "flex" : "hidden md:flex"}`}>
          {selectedUser ? (
            <>
              {selectingMsgs ? (
                <div className="absolute top-0 inset-x-0 z-30 room-bar flex items-center justify-between glass-bar px-3">
                  <button onClick={stopMessageSelect} aria-label="Cancel selection" className="p-2 -ml-2 text-gray-600 dark:text-gray-300">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                  <p className="font-bold text-sm min-w-0 truncate">{selectedMsgs.size} selected</p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => setSelectedMsgs(new Set(visible.map((m) => m.id)))} className="h-9 px-3 rounded-full text-sm font-bold text-[var(--accent)] active:bg-[var(--accent)]/10">{selectedMsgs.size === visible.length ? "None" : "All"}</button>
                    <button onClick={() => { if (selectedMessages.length === 1) setForwardMsg(selectedMessages[0]); }} disabled={selectedMessages.length !== 1} className="h-9 px-3 rounded-full text-sm font-semibold active:bg-black/5 dark:active:bg-white/10 disabled:opacity-35">Share</button>
                    <button onClick={() => { if (selectedMessages.length) setDeleteAsk(selectedMessages); }} disabled={!selectedMessages.length} className="h-9 px-4 rounded-full bg-red-500 text-white text-sm font-bold disabled:opacity-35 press">Delete</button>
                  </div>
                </div>
              ) : (
                <div className="absolute top-0 inset-x-0 z-20 room-bar flex items-center justify-between glass-bar">
                  <div className="flex items-center gap-3 min-w-0">
                    <button onClick={closeChat} aria-label="Back" className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    {/* The picture opens the story when there is one to watch, otherwise it opens the details page like the name does */}
                    <div className="relative shrink-0">
                      {selectedStory ? (
                        <Avatar url={selectedStory.media_url} name={selectedUser.username} size={40} ring userId={selectedUser.id} username={selectedUser.username} />
                      ) : (
                        <button data-details-trigger onClick={() => setShowDetails((v) => !v)} aria-label="Conversation details" className="block rounded-full">
                          <Avatar url={selectedUser.avatar_url} name={selectedUser.username} size={40} ring={false} />
                        </button>
                      )}
                      {otherOnline && <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-[var(--app-bg)] pointer-events-none" />}
                    </div>
                    <button data-details-trigger onClick={() => setShowDetails((v) => !v)} aria-label="Conversation details" className="min-w-0 text-left press">
                      <h3 className="font-bold text-sm md:text-base leading-tight truncate">{selectedUser.display_name}</h3>
                      {otherOnline && <p className="text-xs truncate text-gray-500">Active now</p>}
                    </button>
                  </div>
                </div>
              )}

              <div className="relative flex-1 min-h-0">
                <div ref={scrollerRef} onScroll={onScrollMessages} className="h-full overflow-y-auto overflow-x-hidden no-scrollbar overscroll-contain px-4 pb-4 md:px-6 md:pb-6 pt-[calc(max(0.75rem,env(safe-area-inset-top))+4.75rem)]">
                  <div ref={contentRef} className="space-y-3">
                  {messagesLoading ? <LoadingGate delay={150}><MessagesSkeleton /></LoadingGate> : (
                    <>
                      {messageList}
                {outbox.filter((o) => o.conversationId === conversationId).length > 0 && (
                  <div className="space-y-2 mt-1.5">
                    {outbox.filter((o) => o.conversationId === conversationId).map((o) => <OutboxBubble key={o.id} item={o} onRetry={() => retryOutbox(o.id)} onRemove={() => removeOutbox(o.id)} />)}
                  </div>
                )}
                      {otherTyping && <div className="flex"><span className="px-4 py-2.5 rounded-2xl bg-[#EFE9DB] dark:bg-[#191947] text-gray-500 text-sm anim-fade"><LiveDots voice={otherVoice} size="md" /></span></div>}
                    </>
                  )}
                  {refused.filter((r) => r.conversationId === conversationId).map((r) => (
                    <div key={r.id} className="px-4 mt-2 flex flex-col items-end gap-2" role="alert">
                      <div className="flex items-center gap-2 max-w-[85%]">
                        <span aria-hidden className="shrink-0 w-7 h-7 rounded-full border-2 border-red-500 text-red-500 flex items-center justify-center text-[15px] font-black leading-none">!</span>
                        <div className="bg-blue-600 text-white px-4 py-2.5 rounded-[22px] text-[15px] break-words whitespace-pre-wrap">{r.text}</div>
                      </div>
                      <p className="self-center w-full max-w-sm text-center text-[13.5px] leading-snug rounded-2xl px-4 py-3 bg-black/[0.06] dark:bg-white/10 text-gray-600 dark:text-gray-300 ui-glass">
                        {r.kind === "ban"
                          ? <>Due to multiple Community Guideline violations, you&rsquo;re temporarily prevented from sending and receiving messages. View details in your app notifications.</>
                          : <>This message wasn&rsquo;t sent because it contains words that aren&rsquo;t allowed on Parrel. Please edit it and try again. <Link href="/guidelines" className="font-semibold underline">Community Guidelines</Link></>}
                      </p>
                    </div>
                  ))}
                  <div ref={bottomRef} />
                  </div>
                </div>

                {/* Older messages are loading above */}
                <div aria-hidden className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 transition-opacity duration-150 ${loadingOlderUi ? "opacity-100" : "opacity-0"}`}>
                  <Skeleton className="h-6 w-28 rounded-full" />
                </div>

                {/* Always mounted so it fades and slides instead of popping in and out */}
                <button
                  onClick={jumpToBottom}
                  tabIndex={showJump ? 0 : -1}
                  aria-hidden={!showJump}
                  aria-label="Jump to the latest message"
                  className={`absolute right-4 bottom-3 z-20 w-11 h-11 rounded-full bg-white dark:bg-[#191947] border border-gray-200 dark:border-gray-700 shadow-xl flex items-center justify-center text-gray-700 dark:text-gray-200 transition-all duration-200 ease-out active:scale-90 ${showJump ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-3 scale-75 pointer-events-none"}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M19 9l-7 7-7-7" /></svg>
                  {missed > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-blue-500 text-white text-[11px] font-bold flex items-center justify-center">{missed > 9 ? "9+" : missed}</span>}
                </button>
              </div>

              {sendError && <p className="px-4 pb-1 text-xs text-red-500 shrink-0">{sendError}</p>}
              {replyTo && <ReplyBar replyTo={replyTo} who={replyTo.sender_id === user.id ? "yourself" : `@${selectedUser.username}`} onCancel={() => setReplyTo(null)} />}
              {toast?.undo && <UndoBar text={toast.text} onUndo={() => toast.undo?.()} onDismiss={() => setToast(null)} className={showDetails ? "max-md:hidden" : ""} />}
              <div className="p-3 md:p-4 bg-[var(--app-bg)] border-t border-gray-100 dark:border-gray-800 shrink-0 composer-pad">
                {pending.length > 0 && !recordingVoice && (
                  <div className="mb-3 p-3 rounded-2xl bg-gray-50 dark:bg-[#0A084B] anim-pop">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                      {pendingPreviews.map((p, i) => (
                        <div key={p.url} className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-gray-200 dark:bg-gray-800 flex items-center justify-center">
                          {p.kind === "image" ? (
                            <button onClick={() => setEditIndex(i)} aria-label="Edit photo" className="absolute inset-0"><img src={p.url} alt="" className="w-full h-full object-cover" /></button>
                          ) : p.kind === "video" ? <button onClick={() => setVideoEdit({ index: i })} aria-label="Edit video" className="absolute inset-0"><video src={`${p.url}#t=0.1`} muted playsInline preload="metadata" className="w-full h-full object-cover" /></button> : <span className="text-[10px] font-semibold px-1 text-center break-all line-clamp-3">{p.file.name}<br />{formatBytes(p.file.size)}</span>}
                          {(p.kind === "image" || p.kind === "video") && <span aria-hidden className="pointer-events-none absolute bottom-2 left-2 h-9 px-3.5 rounded-full glass text-white text-xs font-bold flex items-center gap-1.5" style={{ background: "rgba(10, 8, 75,.6)" }}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" /></svg>Edit</span>}
                          <button onClick={() => setPending((all) => all.filter((_, idx) => idx !== i))} aria-label="Remove" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center press"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg></button>
                        </div>
                      ))}
                      <button onClick={() => setAttachMenu(true)} aria-label="Add more" className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center text-2xl text-gray-400 shrink-0">+</button>
                    </div>
                    {pendingPreviews.every((p) => p.kind === "image" || p.kind === "video") && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <ViewModePicker mode={pendingMode} seconds={pendingSeconds} allowTimer={!hasVideo} onChange={(m, s) => { setPendingMode(m); setPendingSeconds(s); }} />
                        {pendingPreviews.some((p) => p.kind === "image") && (
                          <button type="button" onClick={() => { haptic(6); setPendingHd((v) => !v); }} aria-pressed={pendingHd} aria-label={pendingHd ? "HD on, original quality" : "HD off, compressed"} className={`h-12 px-4 rounded-full inline-flex items-center justify-center gap-2 backdrop-blur-xl border transition-all active:scale-95 ${pendingHd ? "bg-[var(--accent)]/25 border-[var(--accent)]/60 text-[var(--app-text)] shadow-[0_0_18px_-4px_var(--accent)]" : "bg-white/40 dark:bg-white/10 border-white/50 dark:border-white/15 text-[var(--app-text)]"}`}>
                            <span className={`text-[13px] font-black tracking-wide ${pendingHd ? "text-[var(--accent)]" : ""}`}>HD</span>
                            {pendingHd && <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-current" />}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {recordingVoice ? (
                  <VoiceRecorder onSend={sendVoice} onCancel={() => setRecordingVoice(false)} />
                ) : (
                  <form onSubmit={sendMessage} className="flex items-center gap-2">
                    {/* One + button opens the media tray: library, camera and files */}
                    <button type="button" onClick={() => { haptic(6); setAttachMenu(true); }} aria-label="Add media" className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-90 bg-gray-100 dark:bg-[#16146A] text-gray-700 dark:text-gray-200">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 5v14m7-7H5" /></svg>
                    </button>
                    {attachMenu && <MediaTray onFiles={addFiles} onCamera={() => setCameraOpen(true)} onClose={() => setAttachMenu(false)} />}

                    <input type="text" value={newMessage} onChange={(e) => onTyping(e.target.value)} placeholder={pending.length > 0 ? "Add a caption..." : "Message..."} className="flex-1 min-w-0 h-11 px-4 rounded-full bg-gray-100 dark:bg-[#16146A] border border-transparent focus:border-gray-300 dark:focus:border-gray-700 text-[16px] text-gray-900 dark:text-white outline-none placeholder-gray-500 transition-colors" />

                    {newMessage.trim() || pending.length > 0 ? (
                      <button type="submit" disabled={uploading} aria-label="Send" className="w-11 h-11 rounded-full bg-blue-500 text-white flex items-center justify-center active:scale-90 transition disabled:opacity-50 shrink-0">
                        {uploading ? <span className="text-sm">...</span> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>}
                      </button>
                    ) : (
                      <button type="button" onClick={() => { haptic(10); setRecordingVoice(true); }} aria-label="Record a voice note" className="w-11 h-11 rounded-full bg-gray-100 dark:bg-[#16146A] text-gray-700 dark:text-gray-200 flex items-center justify-center active:scale-90 transition shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-14 0m7 7v3m-4 0h8M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3z" /></svg>
                      </button>
                    )}
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 p-8 text-center">
              <h2 className="text-xl font-bold text-black dark:text-white mb-2">Your messages</h2>
              <p className="text-sm max-w-sm">Send photos, posts and products to a friend. Pick a conversation or start a new one.</p>
            </div>
          )}

          {/* Details: a floating card on desktop so the chat keeps its width, a full page on phones. Same glass look as Settings, Admin and Store management. */}
          {selectedUser && showDetails && (
            <div data-details-panel className="details-panel anim-side">
             <div className="ui-page h-full flex flex-col overflow-hidden md:border-l md:border-[var(--card-edge)] md:shadow-2xl">
              <div className="shrink-0 room-bar flex items-center gap-3 glass-bar">
                <button onClick={() => setShowDetails(false)} aria-label="Close details" className="p-2 -ml-2 text-gray-600 dark:text-gray-300 press">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                </button>
                <h3 className="font-bold text-base leading-tight">Details</h3>
              </div>
              <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                {/* The person, on the same hero card as the Settings page */}
                <div className="px-4 pt-4">
                  <div className="ui-hero ui-hero-photo flex flex-col items-center text-center p-5 pt-7">
                    {(selectedUser.banner_url || selectedUser.avatar_url) && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <CachedImage aria-hidden alt="" priority src={selectedUser.banner_url || selectedUser.avatar_url} className="absolute inset-0 w-full h-full object-cover scale-105 blur-[2px] pointer-events-none" />
                        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-black/10 pointer-events-none" />
                      </>
                    )}
                    <div className="relative z-10 flex flex-col items-center">
                      <Avatar url={selectedStory ? selectedStory.media_url : selectedUser.avatar_url} name={selectedUser.username} size={84} ring={!!selectedStory} userId={selectedUser.id} username={selectedUser.username} className="text-3xl ring-2 ring-white/30" />
                      <p className="font-extrabold text-[20px] mt-2.5 leading-tight break-words max-w-full">{selectedUser.display_name || selectedUser.username}</p>
                      <p className="text-[13px] opacity-80 break-words">@{selectedUser.username}</p>
                      {(otherOnline || otherTyping) && <span className="ui-hero-chip mt-2.5 inline-flex items-center gap-1.5 h-7 px-3 text-xs font-semibold"><span className="w-1.5 h-1.5 rounded-full bg-green-400" />{otherTyping ? <LiveDots voice={otherVoice} /> : "Active now"}</span>}
                    </div>
                  </div>
                </div>

                {/* The things people do most, as glass tiles */}
                <div className={`grid ${selectedChat ? "grid-cols-4" : "grid-cols-1"} gap-2 px-4 pt-3 pb-4`}>
                  {[
                    { label: "Profile", href: `/user/${selectedUser.username}`, icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
                    ...(selectedChat ? [
                      { label: selectedChat.isMuted ? "Unmute" : "Mute", onClick: () => handleQuickAction("mute", selectedChat), icon: BELL_ON, kind: "bell", slashed: !selectedChat.isMuted },
                      { label: selectedChat.isPinned ? "Unpin" : "Pin", onClick: () => handleQuickAction("pin", selectedChat), icon: PIN_ICON, kind: "pin", slashed: !!selectedChat.isPinned },
                      { label: "More", onClick: () => setDetailsMenu("main"), icon: "M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" },
                    ] : []),
                  ].map((b: any) => {
                    const inner = (<>
                      <span className={`ui-tile ${b.danger ? "ui-tile-danger" : ""}`}>{b.kind ? <TileIcon d={b.icon} slashed={b.slashed} kind={b.kind} /> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={b.icon} /></svg>}</span>
                      <span className={`text-[12.5px] font-semibold ${b.danger ? "text-red-500" : ""}`}>{b.label}</span>
                    </>);
                    const cls = "ui-card-sm flex flex-col items-center gap-1.5 py-3 active:scale-[0.97] transition-transform";
                    return b.href ? <Link key={b.label} href={b.href} className={cls}>{inner}</Link> : <button key={b.label} onClick={b.onClick} className={cls}>{inner}</button>;
                  })}
                </div>

                <div className="px-4 pt-1">
                  <SharedHistory
                    messages={visible}
                    myId={user.id}
                    nameOf={personName}
                    onOpenMedia={(items, i) => setViewer({ items, start: i, mode: "keep" })}
                    onOpenFile={(f) => setFileView(f)}
                    onGoToMessage={goToMessage}
                    onForward={(m) => setForwardMsg(m)}
                    onDelete={(list) => setDeleteAsk(list)}
                    onDeleteItem={(m, url) => askDeleteItem(m.id, { url })}
                    onToast={(text) => setToast({ text })}
                    tabRequest={detailsTab}
                  />
                </div>
              </div>
             </div>
            </div>
          )}
        </div>

      </div>

      {forwardMsg && <ShareModal text={forwardMsg.content || ""} title="Forward message" onClose={() => setForwardMsg(null)} attachments={forwardMsg.attachments} viewMode={forwardMsg.view_mode} timerSeconds={forwardMsg.timer_seconds} />}

      {viewer && (
        <AttachmentViewer
          items={viewer.items}
          start={viewer.start}
          mode={viewer.mode}
          timerSeconds={viewer.timerSeconds}
          onClose={() => setViewer(null)}
          onGoToMessage={goToMessage}
          onAllMedia={() => { setViewer(null); setShowDetails(true); setDetailsTab((d) => ({ tab: "media", n: (d?.n || 0) + 1 })); }}
          onShare={(it) => { const m = messageById(it.meta?.messageId); if (m) setForwardMsg(m); }}
          onReply={(id) => { const m = messageById(id); if (m) { setViewer(null); setReplyTo(m); } }}
          onDelete={(id, item) => askDeleteItem(id, item)}
        />
      )}
      {postViewer && <MediaViewer startPostId={postViewer.id} startIndex={0} onClose={() => setPostViewer(null)} />}
      {fileView && (
        <FileViewer
          file={fileView}
          onClose={() => setFileView(null)}
          onGoToMessage={goToMessage}
          onShare={(f) => { const m = messageById(f.meta?.messageId); if (m) setForwardMsg(m); }}
          onDelete={(id) => askDeleteItem(id, fileView)}
        />
      )}
      {deleteAtt && (() => {
        const mine = !!user && deleteAtt.m.sender_id === user.id;
        return (
          <ChoiceSheet
            title="Delete this item?"
            message="The rest of the message stays."
            choices={[
              ...(mine ? [{ label: "Delete for everyone", hint: "Removed from both chats", danger: true, onClick: () => { setViewer(null); setFileView(null); removeAttachment(deleteAtt.m, deleteAtt.url, "everyone"); } }] : []),
              { label: "Delete for me", hint: "Only removed from your view", danger: !mine, onClick: () => { setViewer(null); setFileView(null); removeAttachment(deleteAtt.m, deleteAtt.url, "me"); } },
            ]}
            onClose={() => setDeleteAtt(null)}
          />
        );
      })()}
      {deleteAsk && (() => {
        const mine = !!user && deleteAsk.every((m) => m.sender_id === user.id);
        const n = deleteAsk.length;
        return (
          <ChoiceSheet
            title={n > 1 ? `Delete ${n} messages?` : "Delete this message?"}
            message={mine ? "You can remove it for both of you, or only for you." : "This removes it for you only. The other person still has it."}
            choices={[
              ...(mine ? [{ label: "Delete for everyone", hint: "Removed from both chats", danger: true, onClick: () => { setViewer(null); setFileView(null); removeMessages(deleteAsk, "everyone"); } }] : []),
              { label: "Delete for me", hint: "Only removed from your view", danger: !mine, onClick: () => { setViewer(null); setFileView(null); removeMessages(deleteAsk, "me"); } },
            ]}
            onClose={() => setDeleteAsk(null)}
          />
        );
      })()}
      {chatDeleteAsk && (
        <ChoiceSheet
          title="Delete this conversation?"
          message="It disappears from your list. The other person keeps their copy."
          choices={[{ label: "Delete conversation", danger: true, onClick: () => { handleQuickAction("delete", chatDeleteAsk); } }]}
          onClose={() => setChatDeleteAsk(null)}
        />
      )}
      {clearChatAsk && (
        <ChoiceSheet
          title="Clear this chat?"
          message="Every message disappears for you. The other person keeps their copy, and new messages still arrive."
          choices={[{ label: "Clear chat", danger: true, onClick: () => { setClearChatAsk(false); removeMessages(visible, "me"); } }]}
          onClose={() => setClearChatAsk(false)}
        />
      )}
      {toast && (() => {
        const inRoom = !!toast.undo && !!selectedUser;
        if (inRoom && !showDetails) return null;
        const node = <Toast text={toast.text} onAction={toast.undo} onDismiss={() => setToast(null)} />;
        return inRoom ? <div className="md:hidden">{node}</div> : node;
      })()}
      {detailsMenu === "main" && selectedUser && (
        <AnchoredMenu
          top={60}
          onClose={() => setDetailsMenu((m) => (m === "main" ? null : m))}
          actions={[
            { label: "Share profile", icon: "M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z", onClick: () => { shareDetailsPerson(); } },
            { label: "Clear chat", icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16", onClick: () => { setDetailsMenu(null); setClearChatAsk(true); } },
            { label: "Report", icon: "M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z", onClick: () => setTimeout(() => setDetailsMenu("report"), 0) },
            { label: "Block", danger: true, icon: "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636", onClick: () => setTimeout(() => setDetailsMenu("block"), 0) },
          ]}
        />
      )}
      {detailsMenu === "report" && selectedUser && (
        <ChoiceSheet
          title="Why are you reporting this account?"
          choices={["Spam or fake account", "Harassment or bullying", "Scam or fraud", "Inappropriate content", "Pretending to be someone else"].map((reason) => ({ label: reason, onClick: () => { reportDetailsPerson(reason); } }))}
          onClose={() => setDetailsMenu(null)}
        />
      )}
      {detailsMenu === "block" && selectedUser && (
        <ChoiceSheet
          title={`Block @${selectedUser.username}?`}
          message="You will not see each other, and neither of you can message or follow the other."
          choices={[{ label: "Block", danger: true, onClick: () => { blockDetailsPerson(); } }]}
          onClose={() => setDetailsMenu(null)}
        />
      )}
      {cameraOpen && <CameraCapture onClose={() => setCameraOpen(false)} onCaptured={(r) => { setCameraOpen(false); setCaptured(r); }} />}
      {editIndex !== null && pending[editIndex] && (
        // The same editor as the post page: filters, edit sliders, ratio and draw
        <PostMediaEditor
          file={pending[editIndex]}
          hd={pendingHd}
          onHd={setPendingHd}
          onCancel={() => setEditIndex(null)}
          onDone={(edited) => {
            setPending((all) => all.map((f, i) => (i === editIndex ? edited : f)));
            setEditIndex(null);
          }}
        />
      )}
      {videoEdit && (() => {
        const src = pending[videoEdit.index];
        if (!src) return null;
        return <VideoEditor file={src} fileName={src.name || "video"} onCancel={() => setVideoEdit(null)} hd={pendingHd} onHd={setPendingHd} onDone={(f) => {
          setPending((all) => all.map((x, i) => (i === videoEdit.index ? f : x)));
          setVideoEdit(null);
        }} />;
      })()}
      {captured?.kind === "image" && capturedFile && (
        <PostMediaEditor file={capturedFile} hd={capHd} onHd={setCapHd} doneLabel="Send" footer={captureFooter}
          onCancel={() => setCaptured(null)}
          onDone={(edited) => { sendCaptured({ blob: edited, mode: capMode, seconds: capSeconds }); }} />
      )}
      {captured?.kind === "video" && (
        <VideoEditor file={captured.blob} fileName="capture" hd={capHd} onHd={setCapHd} doneLabel="Send" footer={captureFooter}
          onCancel={() => setCaptured(null)}
          onDone={(f) => { sendCaptured({ blob: f, mode: capMode, seconds: capSeconds }); }} />
      )}

      {showNewMessageModal && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-fade" onClick={() => setShowNewMessageModal(false)}>
          <div className="bg-white dark:bg-[#0A084B] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] anim-pop" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between relative">
              <h2 className="font-bold text-lg absolute left-1/2 -translate-x-1/2">New message</h2>
              <button onClick={() => setShowNewMessageModal(false)} aria-label="Close" className="ml-auto text-gray-500 z-10"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center gap-3">
              <span className="font-semibold text-sm">To:</span>
              <input type="text" placeholder="Search users..." value={modalSearchQuery} onChange={(e) => setModalSearchQuery(e.target.value)} className="flex-1 min-w-0 bg-transparent border-none outline-none text-[16px] placeholder-gray-500" autoFocus />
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
    <Suspense fallback={<LoadingGate><ChatPageSkeleton /></LoadingGate>}>
      <ChatContent />
    </Suspense>
  );
}

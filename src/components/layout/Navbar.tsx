"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { showToast } from "@/lib/toast";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useStories } from "@/components/providers/StoriesProvider";
import { useHistoryLayer } from "@/hooks/useHistoryLayer";
import NotificationsPanel from "@/features/notifications/NotificationsPanel";
import { uploadMedia } from "@/lib/social";
import { loginUrl, getAuthUser } from "@/lib/auth";
import CreatePostModal, { CreateMode } from "@/features/feed/components/CreatePostModal";
import AccountSheet, { AccountSync } from "@/components/layout/AccountSheet";
import { haptics } from "@/lib/haptics";
import { useIsDark } from "@/hooks/useIsDark";
import PopRow from "@/components/ui/PopRow";
import { useKeyboardOpen } from "@/hooks/useVisualViewport";

const ICONS = {
  shop: "M3 9l1.6-5h14.8L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9.5 20v-5h5v5",
  feed: "M5 3h14a1 1 0 011 1v7H4V4a1 1 0 011-1zM4 13h16v7a1 1 0 01-1 1H5a1 1 0 01-1-1v-7zM8 7h5m-5 10h8",
  home: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  plus: "M12 4v16m8-8H4",
  chat: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  cart: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z",
  bell: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  settings: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
  moon: "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z",
  logout: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  menu: "M4 6h16M4 12h16M4 18h16",
};
type IconName = keyof typeof ICONS;

// Lines that would disappear inside a solid fill are drawn again on top in the background colour
const DETAIL: Partial<Record<IconName, string>> = {
  shop: "M9.5 20v-5h5v5",
  feed: "M8 7h5m-5 10h8",
  chat: "M8 12h.01M12 12h.01M16 12h.01",
};

function Icon({ name, className = "w-6 h-6", filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  // The page you are on is a solid filled icon in the accent colour; the others are plain outlines
  return (
    <svg className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={ICONS[name]} />
      {filled && DETAIL[name] && <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={name === "chat" ? 2.4 : 1.9} stroke="var(--app-bg)" fill="none" d={DETAIL[name]} />}
    </svg>
  );
}

// Remembered between pages, because each page draws its own navigation bar. This stops the badge and sign-in state
// from resetting and refetching every time you move to another page.
const adminCache: { value: boolean | null } = { value: null };
const navCache: { unread: number; meId: string | null; guest: boolean; hasStore: boolean | null; at: number } = { unread: 0, meId: null, guest: false, hasStore: null, at: 0 };

const NAV = {
  shop: { href: "/", label: "Shop", icon: "shop" as const },
  feed: { href: "/feed", label: "Feed", icon: "feed" as const },
  explore: { href: "/explore", label: "Explore", icon: "search" as const },
  messages: { href: "/chat", label: "Messages", icon: "chat" as const },
  cart: { href: "/cart", label: "Cart", icon: "cart" as const },
  profile: { href: "/profile", label: "Profile", icon: "user" as const },
};

export default function Navbar({ hideTopBar = false, hideBottom = false }: { hideTopBar?: boolean; hideBottom?: boolean } = {}) {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const { setTheme } = useTheme();
  // What is on screen, so "system" that is currently dark shows as on
  const isDark = useIsDark();
  const theme = isDark ? "dark" : "light";
  const { refresh: refreshStories, openStory } = useStories();

  const [isHovered, setIsHovered] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [mounted, setMounted] = useState(false);
  const keyboardOpen = useKeyboardOpen();
  // Before the first paint, so the bottom bar is there from the first frame of every page (no blink when moving between pages)
  const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
  useIso(() => setMounted(true), []);
  const [showCreate, setShowCreate] = useState(false);
  const lpTimer = useRef<any>(null);
  const lpFired = useRef(false);
  const [accountSheet, setAccountSheet] = useState<null | "menu" | "logout">(null);
  const [showNotifs, setShowNotifs] = useState(false);
  useHistoryLayer(showNotifs, () => setShowNotifs(false));
  const [createMode, setCreateMode] = useState<CreateMode | null>(null);
  const [unreadCount, setUnreadCount] = useState(navCache.unread);
  const [chatUnread, setChatUnread] = useState(false);
  const [hasStore, setHasStore] = useState<boolean | null>(navCache.hasStore);
  const [uploadingStory, setUploadingStory] = useState(false);
  const [meId, setMeId] = useState<string | null>(navCache.meId);
  const [guest, setGuest] = useState(navCache.guest);
  const [isAdmin, setIsAdmin] = useState(adminCache.value === true);
  const [barHidden, setBarHidden] = useState(false);
  // Own profile on a phone: no top bar at all, the cart, bell and menu sit on the banner as glass circles
  const ownProfile = pathname === NAV.profile.href;
  // Your profile and anyone else's: no top bar on a phone, glass buttons sit on the banner instead
  const onProfile = ownProfile || pathname.startsWith("/user/") || (pathname.startsWith("/store/") && pathname !== "/store/create" && pathname !== "/store/settings");
  const storyInput = useRef<HTMLInputElement>(null);
  // The tapped tab lights up the instant a finger touches it, before the next page has loaded
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  useEffect(() => { setPendingTab(null); }, [pathname]);
  // A tap goes straight to router.push, so it can never be lost if the bar re-renders under the finger.
  // The highlight clears by itself if the page does not change (for example a tap on the page you are already on).
  const pendingTimer = useRef<any>(null);
  const hangTimer = useRef<any>(null);
  useEffect(() => { clearTimeout(hangTimer.current); }, [pathname]);
  const goTab = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    haptics.tap();
    if (isCurrent(href)) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setPendingTab(href);
    clearTimeout(pendingTimer.current);
    pendingTimer.current = setTimeout(() => setPendingTab(null), 1500);
    router.push(href);
    // No forced page load any more: it used to fire seconds later (even after you had moved on) and reload the old page
  };
  useEffect(() => () => { clearTimeout(hangTimer.current); clearTimeout(pendingTimer.current); }, []);
  // Every tab page is fetched ahead of time, so tapping one does not wait on the network
  useEffect(() => {
    const t = setTimeout(() => ["/", "/feed", "/chat", "/profile", "/cart"].forEach((r) => { try { router.prefetch(r); } catch { /* ignore */ } }), 400);
    return () => clearTimeout(t);
  }, [router]);

  // Phones: the top bar is glued to the top edge and never slides away
  useEffect(() => {
    let last = window.scrollY;
    let shown = false; // the bar never hides, so this is applied once instead of on every scroll event
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - last;
      // The glued bars read --topbar-h, so it is set in the same moment the top bar moves (no gap while scrolling)
      const inset = "env(safe-area-inset-top, 0px)";
      const setH = (hidden: boolean) => document.documentElement.style.setProperty("--topbar-h", hidden ? inset : `calc(53px + ${inset})`);
      // The top bar stays put now. Hiding it made the search bar and tabs under it lag behind and leave a gap.
      if (delta !== 0 && !shown) { shown = true; setBarHidden(false); setH(false); }
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    // The top bar also covers the phone status bar area when the app is installed, so that space is part of its height
    const inset = "env(safe-area-inset-top, 0px)";
    document.documentElement.style.setProperty("--topbar-h", barHidden ? inset : `calc(53px + ${inset})`);
    return () => { document.documentElement.style.setProperty("--topbar-h", "calc(53px + env(safe-area-inset-top, 0px))"); };
  }, [barHidden]);

  // While the keyboard is open the bars would float over the page, so they step out of the way (see globals.css, html[data-kb]).
  // Two signals are used: the visible area shrinking, and a text box having focus on a touch screen. The second one fires at once
  // and does not depend on what the phone reports about its keyboard, which varies between Safari, home screen apps and Android.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const touch = window.matchMedia("(pointer: coarse)");
    const textFocused = () => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return false;
      if (el.tagName === "TEXTAREA" || el.isContentEditable) return true;
      if (el.tagName !== "INPUT") return false;
      const t = (el as HTMLInputElement).type;
      return !["button", "checkbox", "radio", "range", "file", "submit", "reset", "image", "color"].includes(t);
    };
    const check = () => {
      const shrunk = !!vv && window.innerHeight - vv.height > 140;
      const typing = touch.matches && textFocused();
      if (shrunk || typing) root.setAttribute("data-kb", "1"); else root.removeAttribute("data-kb");
    };
    const onOut = () => { setTimeout(check, 80); setTimeout(check, 350); };
    check();
    window.addEventListener("focusin", check);
    window.addEventListener("focusout", onOut);
    vv?.addEventListener("resize", check);
    return () => {
      window.removeEventListener("focusin", check);
      window.removeEventListener("focusout", onOut);
      vv?.removeEventListener("resize", check);
      root.removeAttribute("data-kb");
    };
  }, []);

  // Keeps the bottom bar on the real bottom edge. If the visible area is ever taller than the page, the bar is lowered by the
  // difference (--nav-gap). This never moves the page's scroll position while someone is scrolling. Only on the chat list, right after
  // the keyboard closes, the page is put back to the top, because iOS can leave it nudged there and that lifts the bar.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const onChatList = pathname === "/chat";
    const timers: ReturnType<typeof setTimeout>[] = [];
    let typedHere = false;
    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const gap = () => {
      if (typing()) return;
      // Measured, not guessed: the bar's real bottom edge is compared with the bottom of what the eye sees. After the keyboard closes,
      // iOS home screen apps can leave the page a few points short, which lifts the bar above the home indicator. Whatever the
      // difference is, the bar is lowered by exactly that, so it always rests on the real bottom edge.
      let g = vv ? Math.max(0, Math.round(vv.height + vv.offsetTop - window.innerHeight)) : 0;
      const nav = document.querySelector<HTMLElement>(".app-bottom-nav");
      if (nav && vv && !root.hasAttribute("data-kb")) {
        const cur = parseFloat(root.style.getPropertyValue("--nav-gap")) || 0;
        const r = nav.getBoundingClientRect();
        if (r.height > 0) g = Math.min(160, Math.max(0, Math.round(vv.offsetTop + vv.height - (r.bottom - cur))));
      }
      if (root.style.getPropertyValue("--nav-gap") !== `${g}px`) root.style.setProperty("--nav-gap", `${g}px`);
    };
    const settleTop = () => { if (onChatList && typedHere && !typing() && window.scrollY !== 0) window.scrollTo(0, 0); };
    const onIn = () => { typedHere = true; };
    const onOut = () => {
      [60, 250, 600, 1200].forEach((ms) => timers.push(setTimeout(() => { gap(); settleTop(); if (ms === 1200) typedHere = false; }, ms)));
    };
    gap();
    window.addEventListener("focusin", onIn);
    window.addEventListener("focusout", onOut);
    vv?.addEventListener("resize", gap);
    vv?.addEventListener("scroll", gap);
    return () => {
      timers.forEach(clearTimeout);
      vv?.removeEventListener("scroll", gap);
      window.removeEventListener("focusin", onIn);
      window.removeEventListener("focusout", onOut);
      vv?.removeEventListener("resize", gap);
    };
  }, [pathname]);

  // Unread badge: refresh on navigation
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { navCache.guest = true; navCache.meId = null; if (!cancelled) setGuest(true); return; }
      navCache.guest = false; navCache.meId = user.id;
      setGuest(false);
      setMeId(user.id);
      // Only admins see the console link. The database decides who is an admin.
      if (adminCache.value === null) { const { data: admin } = await supabase.rpc("is_admin"); adminCache.value = !!admin; }
      if (!cancelled) setIsAdmin(adminCache.value === true);
      // The unread count is only re-checked if the last check is more than 20 seconds old
      if (Date.now() - navCache.at < 20_000) return;
      navCache.at = Date.now();
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false);
      navCache.unread = count || 0;
      if (!cancelled) setUnreadCount(count || 0);
    })();
    setShowMore(false);
    setShowCreate(false);
    setShowNotifs(false);
    return () => { cancelled = true; };
  }, [pathname, supabase]);

  // Red dot on the Chats icon while there are unread messages
  useEffect(() => {
    if (!meId) { setChatUnread(false); return; }
    let off = false;
    const check = async () => {
      const [{ count: a }, { count: b }] = await Promise.all([
        supabase.from("messages").select("id", { count: "exact", head: true }).neq("sender_id", meId).eq("is_read", false),
        supabase.from("chat_settings").select("other_user_id", { count: "exact", head: true }).eq("user_id", meId).eq("is_unread", true),
      ]);
      if (!off) setChatUnread((a || 0) + (b || 0) > 0);
    };
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    check();
    window.addEventListener("parrel:chat-refresh", check);
    document.addEventListener("visibilitychange", onVis);
    return () => { off = true; window.removeEventListener("parrel:chat-refresh", check); document.removeEventListener("visibilitychange", onVis); };
  }, [meId, pathname, supabase]);

  // Click outside collapses every popup
  useEffect(() => {
    const handler = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Element;
      if (!t.closest?.("[data-more-menu]")) setShowMore(false);
      if (!t.closest?.("[data-create-menu]")) setShowCreate(false);
      if (!t.closest?.("[data-notif-panel]") && !t.closest?.("[data-notif-trigger]")) setShowNotifs(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("touchstart", handler); };
  }, []);

  const toggleNotifs = () => { if (guest) return router.push(loginUrl()); setShowNotifs((v) => !v); setShowCreate(false); setShowMore(false); };
  const toggleCreate = async () => {
    if (guest) return router.push(loginUrl());
    setShowCreate((v) => !v);
    setShowNotifs(false);
    if (hasStore === null && meId) {
      const { data } = await supabase.from("stores").select("id").eq("owner_id", meId).maybeSingle();
      navCache.hasStore = !!data;
      setHasStore(!!data);
    }
  };

  // Logging out always asks first, and the sheet also offers switching to another account
  const handleLogout = () => setAccountSheet("logout");

  const addStory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !meId) return;
    setUploadingStory(true);
    try {
      const url = await uploadMedia(supabase, meId, file, "story");
      const { error } = await supabase.from("stories").insert({ user_id: meId, media_url: url });
      if (error) throw error;
      await refreshStories();
      setShowCreate(false);
      openStory(meId);
    } catch (err) {
      console.error(err);
      showToast("Could not post your story. Please try again.");
    } finally {
      setUploadingStory(false);
    }
  };

  const Badge = ({ className = "" }: { className?: string }) =>
    unreadCount > 0 && !showNotifs ? (
      <span className={`absolute min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ${className}`}>
        {unreadCount > 9 ? "9+" : unreadCount}
      </span>
    ) : null;

  const createItems = [
    { label: "Post", hint: "Photos and captions", onClick: () => { setShowCreate(false); setCreateMode("post"); }, icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" },
    { label: "Thread", hint: "Text only, like a tweet", onClick: () => { setShowCreate(false); setCreateMode("thread"); }, icon: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" },
    { label: uploadingStory ? "Uploading..." : "Story", hint: "Disappears in 24 hours", onClick: () => storyInput.current?.click(), icon: "M12 6v6m0 0v6m0-6h6m-6 0H6" },
    { label: "Product", hint: hasStore === false ? "Create your store first" : "List something to sell", onClick: () => router.push(hasStore === false ? "/store/create" : "/dashboard/products/new"), icon: "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" },
  ];

  // Shop lights up on the shop, search, product, store and cart pages. Every other tab stays highlighted on its sub pages too.
  const SHOPPING = ["/explore", "/product", "/store", "/cart"];
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href);
  const isActive = (href: string) => (pendingTab ? pendingTab === href : href === "/" ? pathname === "/" || SHOPPING.some((x) => pathname === x || pathname.startsWith(x + "/")) : pathname === href || pathname.startsWith(href + "/"));

  const CreateMenu = ({ className }: { className: string }) => (
    <div className={`absolute w-64 bg-white dark:bg-[#191947] border border-gray-200 dark:border-gray-800 rounded-2xl shadow-xl py-2 z-[80] anim-pop ${className}`}>
      {createItems.map((item) => (
        <button key={item.label} onClick={item.onClick} disabled={uploadingStory} className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-100 dark:hover:bg-[#2A2A5E] transition-colors disabled:opacity-60">
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} /></svg>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{item.label}</span>
            <span className="block text-xs text-gray-500 truncate">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );

  const expanded = isHovered && !showNotifs;
  const linkClass = (active: boolean) =>
    `flex items-center gap-4 p-3 rounded-xl transition-colors whitespace-nowrap overflow-hidden w-full ${active ? "bg-gray-100 dark:bg-gray-900 font-bold text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900 font-medium"}`;


  // The account menu (phone top bar and desktop sidebar): glass, a hint under every option, no divider lines
  const P = {
    orders: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
    admin: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
    settings: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
    moon: "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z",
    switch: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
    logout: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  };
  const go = (href: string) => { setShowMore(false); router.push(href); };
  const moreRows = (
    <>
      {!guest && <PopRow label="My orders" hint="Track what you have bought" icon={P.orders} onClick={() => go("/orders")} />}
      {isAdmin && <PopRow label="Admin console" hint="Reviews, reports and verification" icon={P.admin} onClick={() => go("/admin")} />}
      <PopRow label="Settings" hint="Account, privacy and notifications" icon={P.settings} onClick={() => go("/settings")} />
      <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-pressed={theme === "dark"} className="w-full min-h-[46px] px-4 py-1.5 rounded-[16px] flex items-center gap-4 text-left active:bg-black/[0.06] dark:active:bg-white/[0.09]">
        <svg className="w-[21px] h-[21px] shrink-0 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={P.moon} /></svg>
        <span className="min-w-0 flex-1 block text-[16px] leading-tight font-semibold">Dark mode</span>
        <span className={`w-10 h-6 rounded-full flex items-center px-0.5 transition-colors shrink-0 ${theme === "dark" ? "bg-[var(--accent)]" : "bg-gray-400/60"}`}><span className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform ${theme === "dark" ? "translate-x-4" : "translate-x-0"}`} /></span>
      </button>
      {!guest && <PopRow label="Switch account" hint="Use another account on this device" icon={P.switch} onClick={() => { setShowMore(false); setAccountSheet("menu"); }} />}
      {!guest && <PopRow label="Log out" hint="You will need to sign in again" icon={P.logout} danger onClick={handleLogout} />}
    </>
  );

  return (
    <>
      <input ref={storyInput} type="file" accept="image/*,video/*" className="hidden" onChange={addStory} />

      {!guest && <AccountSync />}
      {accountSheet && <AccountSheet mode={accountSheet} onClose={() => setAccountSheet(null)} />}

      {/* Phone status bar and notch area: always covered, so scrolling content and sticky headers never show through it */}
      {!onProfile && <div aria-hidden className="md:hidden fixed top-0 inset-x-0 h-[env(safe-area-inset-top,0px)] bg-[var(--app-bg)] z-[55] pointer-events-none" />}

      {!hideTopBar && !onProfile && (
      <>
      {/* Mobile top bar (fixed, with a spacer so content never hides under it) */}
      <div className="md:hidden h-[calc(53px+env(safe-area-inset-top,0px))] shrink-0" />
      <div className={`md:hidden fixed top-0 inset-x-0 h-[calc(53px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] app-topbar flex items-center justify-between glass px-4 border-b z-50 transition-transform duration-300 ${barHidden ? "-translate-y-full" : "translate-y-0"}`}>
        {pathname === "/chat"
          ? <h1 className="h-7 flex items-center text-[22px] font-extrabold tracking-tight">Messages</h1>
          : <h1 className="h-7 flex items-center"><img src="/brand/parrel-wordmark-burgundy.png" alt="Parrel" className="h-7 w-auto dark:hidden" /><img src="/brand/parrel-wordmark-white.png" alt="Parrel" className="h-7 w-auto hidden dark:block" /></h1>}
        <div className="flex items-center gap-3 text-gray-700 dark:text-gray-200">
          <Link href="/cart" aria-label="Cart" className="relative p-1"><Icon name="cart" /></Link>
          {guest ? (
            <Link href={loginUrl()} className="ml-1 px-3 py-1.5 rounded-full bg-black dark:bg-white text-white dark:text-black text-xs font-bold">Log in</Link>
          ) : (
            <button data-notif-trigger onClick={toggleNotifs} aria-label="Notifications" className="relative p-1">
              <Icon name="bell" filled={showNotifs} />
              <Badge className="-top-0.5 -right-0.5" />
            </button>
          )}
          {!guest && pathname === NAV.profile.href && (
            <div data-more-menu className="relative">
              <button onClick={() => setShowMore((v) => !v)} aria-label="More" className="p-1">
                <Icon name="menu" className="w-6 h-6" />
              </button>
          {/* In <body>, not inside the blurred top bar: a blur inside a blur shows nothing, which made this menu see-through */}
          {showMore && mounted && createPortal(
            <div data-more-menu className="md:hidden fixed inset-0 z-[300]" data-popup onClick={() => setShowMore(false)}>
              <div className="absolute inset-0 scrim-plain anim-fade" />
              <div onClick={(e) => e.stopPropagation()} className="absolute top-[calc(env(safe-area-inset-top,0px)+56px)] right-3 w-[232px] max-w-[calc(100vw-1.5rem)] glass-pop rounded-[24px] shadow-2xl p-1.5 anim-pop origin-top-right">
                {moreRows}
              </div>
            </div>,
            document.body
          )}
            </div>
          )}
        </div>
      </div>

      </>
      )}

      {onProfile && !guest && (
        <div className="md:hidden absolute z-[60] right-3 flex items-center gap-2" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)" }}>
          <Link href="/cart" aria-label="Cart" className="glass-circle"><Icon name="cart" className="w-5 h-5" /></Link>
          <button data-notif-trigger onClick={toggleNotifs} aria-label="Notifications" className="glass-circle">
            <Icon name="bell" filled={showNotifs} className="w-5 h-5" />
            <Badge className="-top-0.5 -right-0.5" />
          </button>
          {!ownProfile && (
            <button onClick={() => window.dispatchEvent(new Event("parrel:profile-more"))} aria-label="More actions" className="glass-circle">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></svg>
            </button>
          )}
          {ownProfile && (
          <div data-more-menu className="relative">
            <button onClick={() => setShowMore((v) => !v)} aria-label="More" className="glass-circle"><Icon name="menu" className="w-5 h-5" /></button>
          </div>
          )}
          {ownProfile && showMore && mounted && createPortal(
            <div data-more-menu className="md:hidden fixed inset-0 z-[300]" data-popup onClick={() => setShowMore(false)}>
              <div className="absolute inset-0 scrim-plain anim-fade" />
              <div onClick={(e) => e.stopPropagation()} className="absolute top-[calc(env(safe-area-inset-top,0px)+60px)] right-3 w-[232px] max-w-[calc(100vw-1.5rem)] glass-pop rounded-[24px] shadow-2xl p-1.5 anim-pop origin-top-right">
                {moreRows}
              </div>
            </div>,
            document.body
          )}
        </div>
      )}

      {/* Mobile bottom bar: Shop, Feed, Chats, Profile. Same height and position on every page. */}
      {/* Drawn straight into <body>: no page container (a chat room, a scroller, a filter) can ever move it off the real bottom edge */}
      {mounted && !hideBottom && !keyboardOpen && createPortal(
      <div data-bottom-nav className="app-bottom-nav md:hidden glass border-t z-50 flex justify-around items-stretch pb-[env(safe-area-inset-bottom)]">
        {[NAV.shop, NAV.feed, NAV.messages, NAV.profile].map((l) => {
          const on = isActive(l.href);
          return (
            <Link key={l.href} href={l.href} prefetch onClick={(e) => goTab(e, l.href)} aria-label={l.label} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 min-h-[56px] w-full select-none ${on ? "text-[var(--accent)]" : "text-[#8C8AB0]"}`}>
              <span className="relative w-7 h-7 flex items-center justify-center"><Icon name={l.icon} filled={on} />{l.href === "/chat" && chatUnread && <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#FBF8F1] dark:ring-[#000017]" />}</span>
              <span className={`text-[10px] leading-none ${on ? "font-bold" : "font-medium"}`}>{l.label === "Messages" ? "Chats" : l.label}</span>
            </Link>
          );
        })}
      </div>,
        document.body
      )}

      {/* Desktop sidebar: fixed so it stays put while the feed scrolls */}
      <div className="hidden md:block w-20 shrink-0" />
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`hidden md:flex flex-col fixed left-0 top-0 h-screen border-r border-gray-200 dark:border-gray-800 bg-[var(--app-bg)] p-4 transition-all duration-300 z-[70] ${expanded ? "w-64 shadow-xl" : "w-20"}`}
      >
        <div className="flex items-center mb-8 h-10 overflow-hidden whitespace-nowrap">
          {expanded ? <h1 className="h-9 flex items-center"><img src="/brand/parrel-wordmark-burgundy.png" alt="Parrel" className="h-9 w-auto dark:hidden" /><img src="/brand/parrel-wordmark-white.png" alt="Parrel" className="h-9 w-auto hidden dark:block" /></h1> : <div className="w-10 h-10 rounded-xl bg-[#5a001e] flex items-center justify-center mx-auto shadow-lg shadow-[#5a001e]/30"><img src="/brand/parrel-mark-white.png" alt="Parrel" className="w-7 h-7 object-contain" /></div>}
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          {[NAV.shop, NAV.feed, { href: "/explore", label: "Search", icon: "search" as const }].map((l) => (
            <Link key={l.href} href={l.href} prefetch className={linkClass(l.href === "/" ? pathname === "/" : pathname === l.href)}>
              <Icon name={l.icon} className="w-6 h-6 shrink-0" filled={l.href === "/" ? pathname === "/" : pathname === l.href} />
              {expanded && <span className="truncate">{l.label}</span>}
            </Link>
          ))}

          {[NAV.messages, NAV.cart].map((l) => (
            <Link key={l.href} href={l.href} prefetch className={linkClass(pathname === l.href)}>
              <span className="relative shrink-0"><Icon name={l.icon} className="w-6 h-6" filled={pathname === l.href} />{l.href === "/chat" && chatUnread && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500" />}</span>
              {expanded && <span className="truncate">{l.label}</span>}
            </Link>
          ))}

          <button data-notif-trigger onClick={toggleNotifs} className={linkClass(showNotifs)}>
            <div className="relative shrink-0">
              <Icon name="bell" className="w-6 h-6" filled={showNotifs} />
              <Badge className="-top-1.5 -right-1.5" />
            </div>
            {expanded && <span className="truncate">Notifications</span>}
          </button>

          <Link
            href={NAV.profile.href}
            className={`${linkClass(pathname === NAV.profile.href)} select-none [-webkit-touch-callout:none]`}
            onTouchStart={() => { lpFired.current = false; clearTimeout(lpTimer.current); lpTimer.current = setTimeout(() => { lpFired.current = true; haptics.longPress(); if (!guest) setAccountSheet("menu"); }, 500); }}
            onTouchEnd={() => clearTimeout(lpTimer.current)}
            onTouchMove={() => clearTimeout(lpTimer.current)}
            onTouchCancel={() => clearTimeout(lpTimer.current)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => { if (lpFired.current) { e.preventDefault(); lpFired.current = false; } }}
          >
            <Icon name="user" className="w-6 h-6 shrink-0" filled={pathname === NAV.profile.href} />
            {expanded && <span className="truncate">Profile</span>}
          </Link>
        </nav>

        {guest && (
          <div className="mb-3">
            {expanded ? (
              <div className="space-y-2">
                <Link href={loginUrl()} className="block text-center py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-bold">Log in</Link>
                <Link href="/signup" className="block text-center py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-bold">Sign up</Link>
              </div>
            ) : (
              <Link href={loginUrl()} aria-label="Log in" className="mx-auto w-11 h-11 rounded-xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center"><Icon name="user" className="w-5 h-5" /></Link>
            )}
          </div>
        )}

        <div data-more-menu className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-800 relative">
          <button onClick={() => setShowMore((v) => !v)} className={`w-full flex items-center gap-4 p-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900 whitespace-nowrap overflow-hidden transition-colors ${expanded ? "" : "justify-center"}`}>
            <Icon name="menu" className="w-6 h-6 shrink-0" />
            {expanded && <span className="font-medium">More</span>}
          </button>
          {showMore && (
            <div className="absolute bottom-full left-0 mb-2 w-[240px] glass-pop rounded-[24px] shadow-2xl p-1.5 z-50 anim-pop">
              {moreRows}
            </div>
          )}
        </div>
      </aside>

      {createMode && (
        <CreatePostModal
          mode={createMode}
          onClose={() => setCreateMode(null)}
          onCreated={() => { setCreateMode(null); window.dispatchEvent(new Event("parrel:post-created")); if (pathname !== "/feed") router.push("/feed"); }}
        />
      )}

      {showNotifs && <NotificationsPanel onClose={() => setShowNotifs(false)} onOpened={() => { navCache.unread = 0; setUnreadCount(0); }} />}
    </>
  );
}

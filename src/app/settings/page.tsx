"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import AccountSheet from "@/components/layout/AccountSheet";
import Avatar from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { Group, Row, Icon } from "@/components/ui/Surface";
import InstallApp from "@/components/ui/InstallApp";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  USER_D, LOCK_D, CARD_D, SHIELD_D, BOX_D, INVITE_D, HEART_A_D,
  BELL_D, DATA_D, PALETTE_D, HELP_D, CHAT_D, DOC_D, SWAP_D, OUT_D,
  SEARCH_D, CHART_D, INFO_D, STORE_A_D,
} from "@/components/ui/icons";

const I = {
  user: USER_D, lock: LOCK_D, card: CARD_D, shield: SHIELD_D, box: BOX_D,
  invite: INVITE_D, heart: HEART_A_D, bell: BELL_D, data: DATA_D, palette: PALETTE_D,
  help: HELP_D, chat: CHAT_D, doc: DOC_D, swap: SWAP_D, out: OUT_D,
  search: SEARCH_D, chart: CHART_D, info: INFO_D, store: STORE_A_D,
};

const INDEX: { label: string; hint: string; href: string }[] = [
  { label: "Creator insights", hint: "posts audience followers", href: "/insights" },
  { label: "Manage store", hint: "sales orders customers products dashboard", href: "/dashboard" },
  { label: "About", hint: "policies terms privacy guidelines refund seller", href: "/settings/about" },
  { label: "Ad preferences", hint: "promotions ads", href: "/settings/ads" },
  { label: "Edit profile", hint: "name photo username bio", href: "/profile/edit" },
  { label: "Account", hint: "email password username", href: "/settings/account" },
  { label: "Privacy & Security", hint: "private blocked two factor password", href: "/settings/privacy" },
  { label: "Delivery and payment", hint: "address phone card checkout", href: "/settings/delivery" },
  { label: "My orders", hint: "purchases tracking refund", href: "/orders" },
  { label: "Invite friends", hint: "referral link share invite", href: "/settings/invite" },
  { label: "Saved products", hint: "wishlist saved favourites price drop", href: "/saved" },
  { label: "Notifications", hint: "push alerts email sound", href: "/settings/notifications" },
  { label: "Data and privacy", hint: "export download delete account", href: "/settings/data" },
  { label: "Billing & Plans", hint: "subscription pricing", href: "/pricing" },
  { label: "Appearance", hint: "theme dark light system colour", href: "/settings/appearance" },
  { label: "Help centre", hint: "faq questions answers how to", href: "/help" },
  { label: "Help and feedback", hint: "support contact question bug report idea", href: "/settings/help" },
  { label: "Terms of service", hint: "legal policy", href: "/terms" },
  { label: "Privacy policy", hint: "legal data", href: "/privacy" },
  { label: "Community guidelines", hint: "rules conduct", href: "/guidelines" },
  { label: "Refund policy", hint: "returns money back", href: "/refund-policy" },
  { label: "Seller policy", hint: "store selling rules", href: "/seller-policy" },
];

const CACHE = "parrel_settings_me";
const FLAGS = "parrel_settings_flags";

export default function SettingsPage() {
  const [q, setQ] = useState("");
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? INDEX.filter((r) => `${r.label} ${r.hint}`.toLowerCase().includes(t)) : [];
  }, [q]);
  const [user, setUser] = useState<any>(null);
  // The profile card is remembered between visits, so it never flashes an email address or a blank page before the name arrives
  const [profile, setProfile] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasStore, setHasStore] = useState(false);
  // Which rows exist (Admin console, Manage store) is remembered too. Without it those rows pop in after the page opens
  // and the whole list jumps every time you come back from a settings page.
  useLayoutEffect(() => {
    try { const c = JSON.parse(sessionStorage.getItem(CACHE) || "null"); if (c) setProfile(c); } catch {}
    try { const f = JSON.parse(sessionStorage.getItem(FLAGS) || "null"); if (f) { setIsAdmin(!!f.admin); setHasStore(!!f.store); } } catch {}
  }, []);
  const [sheet, setSheet] = useState<null | "menu" | "logout">(null);
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const [{ data: admin }, { data: prof }, { data: st }] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.from("profiles").select("username, display_name, avatar_url").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      setIsAdmin(!!admin);
      setHasStore(!!st);
      try { sessionStorage.setItem(FLAGS, JSON.stringify({ admin: !!admin, store: !!st })); } catch {}
      if (prof) { setProfile(prof); try { sessionStorage.setItem(CACHE, JSON.stringify(prof)); } catch {} }
    })();
  }, [router, supabase]);

  const searching = q.trim().length > 0;
  const shownName = profile?.display_name || profile?.username || "";

  return (
    <div className="ui-page flex flex-col md:flex-row min-h-screen">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <div className="ui-header ui-header-safe sticky top-0 z-40">
          <div className="ui-wrap !px-0 md:!max-w-[680px]">
            <h1 className="text-[22px] md:text-[26px] font-extrabold tracking-tight leading-tight">Settings</h1>
            <div className="relative mt-2.5">
              <Icon d={I.search} className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" stroke={2} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="ui-field !rounded-full !py-0 h-10 !pl-10 !pr-4" />
            </div>
          </div>
        </div>

        <div className="ui-wrap !px-0 md:!px-7 md:!max-w-[680px] pt-4">
          {searching ? (
            <Group title="Results">
              {found.length === 0 ? <p className="p-5 text-sm text-gray-500">No settings match &ldquo;{q.trim()}&rdquo;.</p> : found.map((r) => <Row key={r.href} label={r.label} href={r.href} />)}
            </Group>
          ) : (
            <>
              <div className="px-4 md:px-0 mb-4">
                <div className="ui-hero flex items-center gap-4 p-4 md:p-5">
                  <Avatar url={profile?.avatar_url} name={profile?.username || "?"} size={64} ring={false} className="ring-2 ring-white/30" />
                  <div className="min-w-0 flex-1 relative z-10">
                    {shownName ? <p className="text-[19px] font-extrabold leading-tight break-words">{shownName}</p> : <Skeleton className="h-5 w-32 !bg-white/25" />}
                    <p className="text-[13px] opacity-80 break-words">{profile?.username ? `@${profile.username}` : "\u00a0"}</p>
                    <Link href="/profile/edit" className="ui-hero-chip inline-flex items-center h-8 px-4 mt-2.5 text-[13px] font-semibold active:scale-95 transition-transform">Edit Profile</Link>
                  </div>
                </div>
              </div>

              <Group title="Your account">
                <Row icon={I.user} label="Account" hint="Edit profile, password, security, subscriptions" href="/settings/account" />
                <Row icon={I.lock} label="Privacy and security" hint="Who can see and message you" href="/settings/privacy" />
                <Row icon={I.card} label="Delivery and payment" hint="Phone, addresses and cards for checkout" href="/settings/delivery" />
                {isAdmin && <Row icon={I.shield} label="Admin console" hint="Manage Parrel" href="/admin" />}
              </Group>
              <Group title="Insights and tools">
                <Row icon={I.chart} label="Creator insights" hint="How your posts and audience are doing" href="/insights" />
                {hasStore && <Row icon={I.store} label="Manage store" hint="Sales, orders, customers and products" href="/dashboard" />}
              </Group>
              <Group title="Shopping">
                <Row icon={I.box} label="My orders" hint="Track, review and request refunds" href="/orders" />
                <Row icon={I.heart} label="Saved products" href="/saved" />
                <Row icon={I.card} label="Billing and plans" hint="Manage your subscription" href="/pricing" />
              </Group>
              <Group title="Community">
                <Row icon={I.invite} label="Invite friends" hint="Share your link" href="/settings/invite" />
                <Row icon={I.bell} label="Notifications" href="/settings/notifications" />
                <Row icon={I.data} label="Your data" hint="Export your data or delete your account" href="/settings/data" />
              </Group>
              <Group title="App">
                <Row icon={I.palette} label="Appearance" hint="Light, Dark, System" href="/settings/appearance" />
                <InstallApp />
              </Group>
              <Group title="Support and about">
                <Row icon={I.help} label="Help centre" hint="Answers to common questions" href="/help" />
                <Row icon={I.chat} label="Help and feedback" hint="Contact us, report a bug, share an idea" href="/settings/help" />
                <Row icon={I.info} label="About" hint="Policies, terms and account information" href="/settings/about" />
              </Group>
              <Group title="Login">
                <Row icon={I.swap} label="Switch account" onClick={() => setSheet("menu")} plain />
                <Row icon={I.out} label="Log out" onClick={() => setSheet("logout")} danger plain />
              </Group>
            </>
          )}
        </div>
      </main>
      {sheet && <AccountSheet mode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

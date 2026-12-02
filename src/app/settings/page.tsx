"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import AccountSheet from "@/components/layout/AccountSheet";
import Avatar from "@/components/ui/Avatar";
import { Group, Row, Icon, Card } from "@/components/ui/Surface";
import Link from "next/link";
import { useRouter } from "next/navigation";

// Icon outlines used by the rows below
const I = {
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  lock: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
  card: "M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z",
  shield: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  box: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  invite: "M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z",
  heart: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  bell: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  data: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4",
  palette: "M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01",
  help: "M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  chat: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  swap: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
  out: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  store: "M3 9l1.5-5h15L21 9M3 9v10a1 1 0 001 1h16a1 1 0 001-1V9M3 9h18M9 20v-6h6v6",
};

const INDEX: { label: string; hint: string; href: string }[] = [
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

export default function SettingsPage() {
  const [q, setQ] = useState("");
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? INDEX.filter((r) => `${r.label} ${r.hint}`.toLowerCase().includes(t)) : [];
  }, [q]);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sheet, setSheet] = useState<null | "menu" | "logout">(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const getUser = async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const [{ data: admin }, { data: prof }] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.from("profiles").select("username, display_name, avatar_url").eq("id", user.id).maybeSingle(),
      ]);
      setIsAdmin(!!admin);
      setProfile(prof);
    };
    getUser();
  }, [router, supabase]);

  if (!mounted || !user) return null;
  const searching = q.trim().length > 0;
  const shownName = profile?.display_name || profile?.username || user.email;

  return (
    <div className="ui-page flex flex-col md:flex-row min-h-screen">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        {/* Glued under the status bar so it never jumps while scrolling */}
        <div className="ui-header sticky top-0 z-40 pt-[calc(env(safe-area-inset-top,0px)+12px)] md:pt-[18px]">
          <div className="ui-wrap ui-wrap-wide !px-0">
            <h1 className="text-[22px] md:text-[26px] font-extrabold tracking-tight leading-tight">Settings</h1>
            <div className="relative mt-2.5">
              <Icon d={I.search} className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" stroke={2} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="ui-field !rounded-full !py-0 h-10 !pl-10 !pr-4" />
            </div>
          </div>
        </div>

        <div className="ui-wrap ui-wrap-wide pt-6 space-y-5">
          {searching ? (
            <Group title="Results">
              {found.length === 0 ? <p className="p-5 text-sm text-gray-500">No settings match &ldquo;{q.trim()}&rdquo;.</p> : found.map((r) => <Row key={r.href} label={r.label} href={r.href} />)}
            </Group>
          ) : (
            <>
              <Link href={profile?.username ? `/user/${profile.username}` : "/profile"} className="ui-hero flex items-center gap-4 p-4 md:p-5 active:scale-[0.99] transition-transform">
                <Avatar url={profile?.avatar_url} name={profile?.username || user.email} size={64} ring={false} className="ring-2 ring-white/30" />
                <div className="min-w-0 flex-1 relative z-10">
                  <p className="text-[19px] font-extrabold leading-tight truncate">{shownName}</p>
                  <p className="text-[13px] opacity-80 truncate">{user.email}</p>
                  <span className="ui-hero-chip inline-flex items-center h-7 px-3 mt-2 text-[12px] font-semibold">View profile</span>
                </div>
                <Icon d="M9 5l7 7-7 7" className="w-5 h-5 opacity-80 relative z-10" stroke={2} />
              </Link>

              <div className="md:grid md:grid-cols-2 md:gap-5 space-y-5 md:space-y-0 items-start">
                <div className="space-y-5">
                  <Group title="Your account">
                    <Row icon={I.user} label="Account" hint={user.email} href="/settings/account" />
                    <Row icon={I.lock} label="Privacy & Security" href="/settings/privacy" />
                    <Row icon={I.card} label="Delivery and payment" hint="Phone, addresses and cards for checkout" href="/settings/delivery" />
                    {isAdmin && <Row icon={I.shield} label="Admin console" hint="Manage Parrel" href="/admin" />}
                  </Group>
                  <Group title="Shopping">
                    <Row icon={I.box} label="My orders" hint="Track, review and request refunds" href="/orders" />
                    <Row icon={I.heart} label="Saved products" href="/saved" />
                    <Row icon={I.card} label="Billing & Plans" hint="Manage your subscription" href="/pricing" />
                  </Group>
                  <Group title="Community">
                    <Row icon={I.invite} label="Invite friends" hint="Share your link" href="/settings/invite" />
                    <Row icon={I.bell} label="Notifications" href="/settings/notifications" />
                    <Row icon={I.data} label="Data and privacy" hint="Export your data or delete your account" href="/settings/data" />
                  </Group>
                </div>
                <div className="space-y-5">
                  <Group title="App preferences">
                    <Row icon={I.palette} label="Appearance" hint="Light, Dark, System" href="/settings/appearance" />
                  </Group>
                  <Group title="Support">
                    <Row icon={I.help} label="Help centre" hint="Answers to common questions" href="/help" />
                    <Row icon={I.chat} label="Help and feedback" hint="Contact us, report a bug, share an idea" href="/settings/help" />
                  </Group>
                  <Group title="Policies">
                    {[["/terms", "Terms of service"], ["/privacy", "Privacy policy"], ["/guidelines", "Community guidelines"], ["/refund-policy", "Refund policy"], ["/seller-policy", "Seller policy"]].map(([href, label]) => (
                      <Row key={href} icon={I.doc} label={label} href={href} />
                    ))}
                  </Group>
                  <Card>
                    <Row icon={I.swap} label="Switch account" onClick={() => setSheet("menu")} plain />
                    <Row icon={I.out} label="Log out" onClick={() => setSheet("logout")} danger plain />
                  </Card>
                </div>
              </div>
            </>
          )}
        </div>
        <p className="text-center text-[11px] text-gray-500 pt-6">Parrel build scroll-fix-2</p>
      </main>
      {sheet && <AccountSheet mode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

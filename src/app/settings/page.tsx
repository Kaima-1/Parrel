"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import AccountSheet from "@/components/layout/AccountSheet";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
  const [mounted, setMounted] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sheet, setSheet] = useState<null | "menu" | "logout">(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
    const getUser = async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) router.push("/login");
      else {
        setUser(user);
        const { data: admin } = await supabase.rpc("is_admin");
        setIsAdmin(!!admin);
      }
    };
    getUser();
  }, [router, supabase]);

  const handleLogout = () => setSheet("logout");

  if (!mounted || !user) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar hideTopBar />
      <main className="flex-1 pb-24 md:pb-8">
        
        {/* Glued under the status bar: it does not move with the app's top bar, so it never jumps while scrolling */}
        <div className="border-b border-gray-200 dark:border-gray-800 px-4 pt-2.5 pb-2.5 md:p-6 sticky top-[env(safe-area-inset-top,0px)] md:top-0 z-40 glass-strong">
          <h1 className="text-lg md:text-xl font-bold text-center md:text-left leading-tight">Settings</h1>
          <div className="relative mt-2 max-w-2xl md:mx-0 mx-auto">
            <svg className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="w-full h-9 bg-black/5 dark:bg-white/10 border border-transparent rounded-full pl-10 pr-4 text-[16px] outline-none focus:bg-white dark:focus:bg-black transition-colors" />
          </div>
        </div>

        <div className={`max-w-2xl mx-auto px-4 pt-3 pb-4 space-y-5 ${q.trim() ? "[&>div:not([data-results])]:hidden" : ""}`}>
          {q.trim() && (
            <div data-results className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              {found.length === 0 ? <p className="p-4 text-sm text-gray-500">No settings match &ldquo;{q.trim()}&rdquo;.</p> : found.map((r, i) => (
                <Link key={r.href} href={r.href} className={`flex items-center justify-between p-4 active:bg-gray-50 dark:active:bg-gray-800 ${i < found.length - 1 ? "border-b border-gray-100 dark:border-gray-800" : ""}`}>
                  <p className="font-semibold">{r.label}</p>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </Link>
              ))}
            </div>
          )}

          <div>
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-1">Your account</h2>
            <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <Link href="/settings/account" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                  <div>
                    <p className="font-semibold">Account</p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/settings/privacy" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  <div>
                    <p className="font-semibold">Privacy & Security</p>
                  </div>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/settings/delivery" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" /></svg>
                  <div>
                    <p className="font-semibold">Delivery and payment</p>
                    <p className="text-xs text-gray-500">Phone, addresses and cards for checkout</p>
                  </div>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              {isAdmin && (
                <Link href="/admin" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                  <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg><div><p className="font-semibold">Admin console</p><p className="text-xs text-gray-500">Disputes, refunds, reports, users and platform settings</p></div></div>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </Link>
              )}
              <Link href="/orders" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg><div><p className="font-semibold">My orders</p><p className="text-xs text-gray-500">Track purchases, confirm delivery, report problems</p></div></div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/settings/invite" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg><div><p className="font-semibold">Invite friends</p><p className="text-sm text-gray-500">Share your link and see who joined</p></div></div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/saved" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg><div><p className="font-semibold">Saved products</p><p className="text-sm text-gray-500">Your wishlist and price drop alerts</p></div></div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/settings/notifications" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg><div><p className="font-semibold">Notifications</p><p className="text-xs text-gray-500">Choose which alerts you get</p></div></div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              <Link href="/settings/data" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4"><svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" /></svg><div><p className="font-semibold">Data and privacy</p><p className="text-xs text-gray-500">Download your data, blocked accounts, delete account</p></div></div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
              {/* MOVED BILLING HERE */}
              <Link href="/pricing" className="flex items-center justify-between p-4 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                  <div>
                    <p className="font-semibold">Billing & Plans</p>
                    <p className="text-xs text-gray-500">Manage your subscription</p>
                  </div>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-1">App preferences</h2>
            <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <Link href="/settings/appearance" className="flex items-center justify-between p-4 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>
                  <div>
                    <p className="font-semibold">Appearance</p>
                    <p className="text-xs text-gray-500">Light, Dark, System</p>
                  </div>
                </div>
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-1">Policies</h2>
            <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              {[["/settings/help", "Help and feedback"], ["/terms", "Terms of service"], ["/privacy", "Privacy policy"], ["/guidelines", "Community guidelines"], ["/refund-policy", "Refund policy"], ["/seller-policy", "Seller policy"]].map(([href, label], i, all) => (
                <Link key={href} href={href} className={`flex items-center justify-between p-4 active:bg-gray-50 dark:active:bg-gray-800 transition-colors ${i < all.length - 1 ? "border-b border-gray-100 dark:border-gray-800" : ""}`}>
                  <p className="font-semibold">{label}</p>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <button onClick={() => setSheet("menu")} className="w-full flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                  <p className="font-semibold">Switch account</p>
                </div>
              </button>
              <button onClick={handleLogout} className="w-full flex items-center justify-between p-4 active:bg-red-50 dark:active:bg-red-900/20 text-red-600 transition-colors">
                <div className="flex items-center gap-4">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                  <p className="font-semibold">Log out</p>
                </div>
              </button>
            </div>
          </div>

        </div>
      </main>
      {sheet && <AccountSheet mode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
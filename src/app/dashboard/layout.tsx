"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";

const TABS = [
  { name: "Overview", href: "/dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { name: "Products", href: "/dashboard/products", icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
  { name: "Orders", href: "/dashboard/orders", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" },
  { name: "Reviews", href: "/dashboard/reviews", icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" },
  { name: "Questions", href: "/dashboard/questions", icon: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" },
  { name: "Customers", href: "/dashboard/customers", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
  { name: "Payouts", href: "/dashboard/payouts", icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" },
  { name: "Marketing", href: "/dashboard/ads", icon: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" },
  { name: "Discounts", href: "/dashboard/discounts", icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" },
  { name: "Import", href: "/dashboard/import", icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" },
  { name: "Plan", href: "/dashboard/plan", icon: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" },
  { name: "Store settings", href: "/dashboard/settings", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabase = createClient();
  const [store, setStore] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const { data } = await supabase.from("stores").select("name, handle, logo_url, verification_status").eq("owner_id", user.id).maybeSingle();
      if (data) setStore(data);
    })();
  }, [supabase]);

  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <div className="flex-1 min-w-0 flex flex-col lg:flex-row">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] p-4 sticky top-0 h-screen">
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">
              {store?.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store?.name?.charAt(0) || "S"}
            </div>
            <div className="min-w-0"><p className="font-bold truncate flex items-center gap-1">{store?.name || "Your store"}{store?.verification_status === "approved" && <span title="Verified" className="inline-flex w-4 h-4 rounded-full bg-blue-500 text-white items-center justify-center text-[10px] shrink-0">✓</span>}</p><p className="text-xs text-gray-500 truncate">{store ? `@${store.handle}` : "Dashboard"}</p></div>
          </div>
          <nav className="flex flex-col gap-1 flex-1 overflow-y-auto no-scrollbar">
            {TABS.map((t) => (
              <Link key={t.href} href={t.href} className={`flex items-center gap-3 px-4 h-11 rounded-full text-sm font-semibold transition-colors ${isActive(t.href) ? "bg-gray-100 dark:bg-gray-800 text-black dark:text-white" : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900"}`}>
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={t.icon} /></svg>
                {t.name}
              </Link>
            ))}
          </nav>
          {store && <Link href={`/store/${store.handle}`} className="mt-3 text-center py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800">View storefront</Link>}
        </aside>

        <main className="flex-1 min-w-0 pb-32 lg:pb-8">
          {/* Mobile tabs: pills, with the active one scrolled into view */}
          <div className="lg:hidden sticky top-[var(--topbar-h,53px)] transition-[top] duration-300 z-40 bg-gray-50/95 dark:bg-black/95 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 pt-3 pb-3">
            <div className="flex items-center gap-3 px-4 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">
                {store?.logo_url ? <img src={store.logo_url} alt="" className="w-full h-full object-cover" /> : store?.name?.charAt(0) || "S"}
              </div>
              <h1 className="text-lg font-black truncate flex-1">{store?.name || "Dashboard"}</h1>
              {store && <Link href={`/store/${store.handle}`} className="h-9 px-4 rounded-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] text-xs font-semibold flex items-center shrink-0">View store</Link>}
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar px-4">
              {TABS.map((t) => (
                <Link key={t.href} href={t.href} ref={(el) => { if (el && isActive(t.href)) el.scrollIntoView({ inline: "center", block: "nearest" }); }} className={`h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap flex items-center shrink-0 transition-colors ${isActive(t.href) ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300"}`}>{t.name}</Link>
              ))}
            </div>
          </div>
          <div className="p-4 md:p-6 lg:p-8 max-w-5xl mx-auto lg:mx-0 pb-28 lg:pb-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, NAV, isNavActive } from "@/components/layout/navIcons";

/**
 * The phone's top bar and bottom bar, drawn exactly like the real ones in Navbar (same size, position and look).
 * Loading screens use these instead of grey boxes. A page's own bar takes over at the same pixels, so the bars never blink
 * or change shape while a page is on its way in.
 */
export function StaticBottomNav() {
  const pathname = usePathname() || "/";
  return (
    <div data-bottom-nav-static className="app-bottom-nav md:hidden glass border-t z-50 flex justify-around items-stretch pb-[env(safe-area-inset-bottom)]">
      {[NAV.shop, NAV.feed, NAV.messages, NAV.profile].map((l) => {
        const on = isNavActive(pathname, l.href);
        return (
          <Link key={l.href} href={l.href} prefetch aria-label={l.label} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 min-h-[56px] w-full select-none ${on ? "text-[var(--accent)]" : "text-[#8C8AB0]"}`}>
            <span className="relative w-7 h-7 flex items-center justify-center"><Icon name={l.icon} filled={on} /></span>
            <span className={`text-[10px] leading-none ${on ? "font-bold" : "font-medium"}`}>{l.label === "Messages" ? "Chats" : l.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function StaticTopBar() {
  const pathname = usePathname() || "/";
  return (
    <>
      <div aria-hidden className="md:hidden fixed top-0 inset-x-0 h-[env(safe-area-inset-top,0px)] bg-[var(--app-bg)] z-[55] pointer-events-none" />
      <div className="md:hidden h-[calc(53px+env(safe-area-inset-top,0px))] shrink-0" />
      <div className="md:hidden fixed top-0 inset-x-0 h-[calc(53px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] app-topbar flex items-center justify-between glass px-4 border-b z-50">
        {pathname === "/chat"
          ? <h1 className="h-7 flex items-center text-[22px] font-extrabold tracking-tight">Messages</h1>
          : <h1 className="h-7 flex items-center"><img src="/brand/parrel-wordmark-burgundy.png" alt="Parrel" className="h-7 w-auto dark:hidden" /><img src="/brand/parrel-wordmark-white.png" alt="Parrel" className="h-7 w-auto hidden dark:block" /></h1>}
        <div className="flex items-center gap-3 text-gray-700 dark:text-gray-200">
          <Link href="/cart" aria-label="Cart" className="relative p-1"><Icon name="cart" /></Link>
          <span className="relative p-1"><Icon name="bell" /></span>
        </div>
      </div>
    </>
  );
}

"use client";

export const ICONS = {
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
export type IconName = keyof typeof ICONS;

// Lines that would disappear inside a solid fill are drawn again on top in the background colour
const DETAIL: Partial<Record<IconName, string>> = {
  shop: "M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9.5 20v-5h5v5",
  feed: "M8 7h5m-5 10h8",
  chat: "M8 12h.01M12 12h.01M16 12h.01",
};

export function Icon({ name, className = "w-6 h-6", filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  // The page you are on is a solid filled icon in the accent colour; the others are plain outlines
  return (
    <svg className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={ICONS[name]} />
      {filled && DETAIL[name] && <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={name === "chat" ? 2.4 : 1.9} stroke="var(--app-bg)" fill="none" d={DETAIL[name]} />}
    </svg>
  );
}


export const NAV = {
  shop: { href: "/", label: "Shop", icon: "shop" as const },
  feed: { href: "/feed", label: "Feed", icon: "feed" as const },
  explore: { href: "/explore", label: "Explore", icon: "search" as const },
  messages: { href: "/chat", label: "Messages", icon: "chat" as const },
  cart: { href: "/cart", label: "Cart", icon: "cart" as const },
  profile: { href: "/profile", label: "Profile", icon: "user" as const },
};

// Shop lights up on the shop, search, product, store and cart pages. Every other tab stays highlighted on its sub pages too.
export const SHOPPING = ["/explore", "/product", "/store", "/cart"];
export const isNavActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" || SHOPPING.some((x) => pathname === x || pathname.startsWith(x + "/")) : pathname === href || pathname.startsWith(href + "/");

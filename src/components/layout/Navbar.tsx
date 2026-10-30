"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/providers/ThemeProvider";

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { theme, setTheme } = useTheme();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const getEmail = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setEmail(user.email ?? null);
    };
    getEmail();
  }, [supabase]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMore(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  // New Order: Home, Explore, Cart, Chat, Profile
  const links = [
    { href: "/", label: "Home", icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /> },
    { href: "/search", label: "Explore", icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /> },
    { href: "/cart", label: "Cart", icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /> },
    { href: "/chat", label: "Messages", icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /> },
    { href: "/profile", label: "Profile", icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /> },
  ];

  if (!mounted) return (
    <>
      <div className="md:hidden h-[53px] bg-white dark:bg-black border-b border-gray-200 dark:border-gray-800"></div>
      <aside className="hidden md:block w-20 bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800 h-screen"></aside>
    </>
  );

  return (
    <>
      {/* Mobile Top Header - Settings Icon Removed */}
      <div className="md:hidden flex items-center justify-between bg-white/80 dark:bg-black/80 backdrop-blur-md px-4 py-3 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-50 w-full transition-colors">
        <h1 className="text-xl font-black tracking-tighter text-gray-900 dark:text-white">StyleSphere</h1>
      </div>

      {/* Mobile Bottom Navigation - Reordered */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-black/90 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 z-50 flex justify-around items-center pb-safe">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={`flex flex-col items-center justify-center p-2.5 w-full ${pathname === link.href ? "text-black dark:text-white" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"}`}>
            <svg className={`w-6 h-6 ${pathname === link.href ? 'fill-current' : 'fill-none'}`} stroke="currentColor" viewBox="0 0 24 24">{link.icon}</svg>
          </Link>
        ))}
      </div>

      {/* Desktop Sidebar */}
      <aside 
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => { setIsHovered(false); setShowMore(false); }}
        className={`hidden md:flex flex-col border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-black p-4 h-screen sticky top-0 transition-all duration-300 z-50 shadow-sm ${isHovered ? 'w-64' : 'w-20'}`}
      >
        <div className="flex items-center mb-8 h-10 overflow-hidden whitespace-nowrap">
          {isHovered ? (
            <h1 className="text-2xl font-black tracking-tighter truncate text-gray-900 dark:text-white">StyleSphere</h1>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center font-bold text-xl mx-auto">S</div>
          )}
        </div>
        
        <nav className="flex flex-col gap-2 flex-1">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={`flex items-center gap-4 p-3 rounded-xl transition-colors whitespace-nowrap overflow-hidden ${pathname === link.href ? "bg-gray-100 dark:bg-gray-900 font-bold text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900 font-medium"}`}>
              <svg className={`w-6 h-6 shrink-0 ${pathname === link.href ? 'fill-current' : 'fill-none'}`} stroke="currentColor" viewBox="0 0 24 24">{link.icon}</svg>
              {isHovered && <span className="truncate">{link.label}</span>}
            </Link>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-800 relative" ref={menuRef}>
          <button 
            onClick={() => setShowMore(!showMore)} 
            className={`w-full flex items-center gap-4 p-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-900 whitespace-nowrap overflow-hidden transition-colors ${isHovered ? '' : 'justify-center'}`}
          >
            <svg className="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            {isHovered && <span className="font-medium">More</span>}
          </button>

          {showMore && (
            <div className="absolute bottom-full left-0 mb-2 w-64 bg-white dark:bg-[#262626] rounded-2xl shadow-[0_4px_24px_rgba(0,0,0,0.2)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6)] overflow-hidden py-2 z-50 border border-gray-100 dark:border-gray-800">
              <Link href="/settings" className="flex items-center gap-4 px-4 py-3 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-[#3a3a3a] transition-colors" onClick={() => setShowMore(false)}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                <span className="font-medium">Settings</span>
              </Link>
              
              <div className="w-full flex items-center justify-between px-4 py-3 text-gray-900 dark:text-white">
                <div className="flex items-center gap-4">
                   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                   <span className="font-medium">Dark mode</span>
                </div>
                <button onClick={toggleTheme} className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors ${theme === 'dark' ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
                  <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform ${theme === 'dark' ? 'translate-x-4' : 'translate-x-0'}`}></div>
                </button>
              </div>

              <div className="h-px bg-gray-200 dark:bg-[#3a3a3a] my-1"></div>
              
              <button onClick={handleLogout} className="w-full flex items-center gap-4 px-4 py-3 text-red-600 dark:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors text-left">
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                 <span className="font-medium">Log out</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
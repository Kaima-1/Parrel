"use client";

import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useTheme } from "@/components/providers/ThemeProvider";

export default function AppearanceSettings() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        
        <div className="bg-white dark:bg-[#16181C] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} className="p-1 active:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-xl font-bold">Appearance</h1>
        </div>

        <div className="max-w-2xl mx-auto p-4 space-y-6 mt-4">
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <button onClick={() => setTheme("light")} className={`flex flex-col items-center justify-center p-4 md:p-6 rounded-2xl border-2 transition-all ${theme === 'light' ? 'border-black dark:border-white bg-white dark:bg-[#16181C] shadow-sm' : 'border-gray-200 dark:border-gray-800 bg-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}>
              <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-500 flex items-center justify-center mb-3">
                 <svg className="w-6 h-6 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              </div>
              <span className="font-bold text-sm md:text-base mb-1">Light</span>
            </button>

            <button onClick={() => setTheme("dark")} className={`flex flex-col items-center justify-center p-4 md:p-6 rounded-2xl border-2 transition-all ${theme === 'dark' ? 'border-black dark:border-white bg-white dark:bg-[#16181C] shadow-sm' : 'border-gray-200 dark:border-gray-800 bg-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}>
              <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-500 flex items-center justify-center mb-3">
                 <svg className="w-6 h-6 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
              </div>
              <span className="font-bold text-sm md:text-base mb-1">Dark</span>
            </button>

            <button onClick={() => setTheme("system")} className={`col-span-2 flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${theme === 'system' ? 'border-black dark:border-white bg-white dark:bg-[#16181C] shadow-sm' : 'border-gray-200 dark:border-gray-800 bg-transparent hover:border-gray-300 dark:hover:border-gray-700'}`}>
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center justify-center">
                   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                 </div>
                 <div className="text-left">
                   <span className="font-bold text-sm md:text-base block">System</span>
                   <span className="text-xs text-gray-500">Sync with device</span>
                 </div>
               </div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
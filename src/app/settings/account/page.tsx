"use client";

import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";

export default function AccountSettings() {
  const router = useRouter();

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0B0B33] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} className="p-1 active:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-xl font-bold">Account</h1>
        </div>

        <div className="max-w-2xl mx-auto p-4 space-y-4 mt-4">
          <div className="bg-white dark:bg-[#0B0B33] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <Link href="/profile/edit" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
              <p className="font-semibold">Edit Profile</p>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
            <Link href="/settings/data" className="w-full flex items-center justify-between p-4 text-red-600 active:bg-red-50 dark:active:bg-red-900/20 transition-colors text-left">
              <p className="font-semibold">Delete Account</p>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
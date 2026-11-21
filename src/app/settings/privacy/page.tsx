"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";

function Toggle({ enabled, onChange }: { enabled: boolean, onChange: () => void }) {
  return (
    <button onClick={onChange} className={`w-11 h-6 rounded-full transition-colors relative flex items-center shrink-0 ${enabled ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'}`}>
      <span className={`w-4 h-4 rounded-full bg-white dark:bg-black shadow-sm transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

export default function PrivacySettings() {
  const router = useRouter();
  const [privateAccount, setPrivateAccount] = useState(false);
  const [activityStatus, setActivityStatus] = useState(true);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0B0B33] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} className="p-1 active:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-xl font-bold">Privacy & Security</h1>
        </div>

        <div className="max-w-2xl mx-auto p-4 space-y-4 mt-4">
          <div className="bg-white dark:bg-[#0B0B33] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <div className="pr-4">
                <p className="font-semibold">Private Account</p>
                <p className="text-xs text-gray-500 mt-1">Only approved people can see your posts.</p>
              </div>
              <Toggle enabled={privateAccount} onChange={() => setPrivateAccount(!privateAccount)} />
            </div>
            <div className="flex items-center justify-between p-4">
              <div className="pr-4">
                <p className="font-semibold">Activity Status</p>
                <p className="text-xs text-gray-500 mt-1">Show when you were last active.</p>
              </div>
              <Toggle enabled={activityStatus} onChange={() => setActivityStatus(!activityStatus)} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
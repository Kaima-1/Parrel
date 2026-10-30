"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useTheme } from "@/components/providers/ThemeProvider";

// Reusable Toggle Component
function Toggle({ enabled, onChange }: { enabled: boolean, onChange: () => void }) {
  return (
    <button 
      onClick={onChange}
      className={`w-11 h-6 rounded-full transition-colors relative flex items-center shrink-0 ${enabled ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'}`}
    >
      <span className={`w-4 h-4 rounded-full bg-white dark:bg-black shadow-sm transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("appearance");
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();
  
  // Mock states for toggles
  const [notifications, setNotifications] = useState(true);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [activityStatus, setActivityStatus] = useState(true);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      
      <main className="flex-1 flex flex-col md:flex-row max-w-5xl mx-auto w-full pb-24 md:pb-0">
        
        {/* Desktop Settings Navigation Sidebar */}
        <aside className="w-full md:w-64 p-4 md:p-8 md:border-r border-gray-200 dark:border-gray-800 shrink-0">
          <h1 className="text-2xl font-bold mb-6 px-2 hidden md:block">Settings</h1>
          
          <div className="flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-4 md:pb-0 scrollbar-hide">
            {[
              { id: "appearance", label: "Appearance", icon: "M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" },
              { id: "account", label: "Your Account", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
              { id: "privacy", label: "Privacy", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
              { id: "notifications", label: "Notifications", icon: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl whitespace-nowrap font-medium transition-colors ${activeTab === tab.id ? 'bg-gray-200 dark:bg-gray-800' : 'hover:bg-gray-100 dark:hover:bg-gray-900 text-gray-600 dark:text-gray-400'}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} /></svg>
                {tab.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Settings Content Area */}
        <div className="flex-1 p-4 md:p-8">
          
          {/* Appearance Tab */}
          {activeTab === "appearance" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div>
                <h2 className="text-xl font-bold mb-1">Appearance</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Customize how StyleSphere looks on your device.</p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Light Mode */}
                  <button onClick={() => setTheme("light")} className={`flex flex-col items-center p-6 rounded-2xl border-2 transition-all ${theme === 'light' ? 'border-black dark:border-white bg-white dark:bg-gray-900' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-transparent'}`}>
                    <div className="w-16 h-16 rounded-full bg-orange-100 text-orange-500 flex items-center justify-center mb-4">
                       <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                    </div>
                    <span className="font-semibold mb-1">Light</span>
                    <span className="text-xs text-gray-500 text-center">Always use light mode</span>
                  </button>

                  {/* Dark Mode */}
                  <button onClick={() => setTheme("dark")} className={`flex flex-col items-center p-6 rounded-2xl border-2 transition-all ${theme === 'dark' ? 'border-black dark:border-white bg-white dark:bg-gray-900' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-transparent'}`}>
                    <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-500 flex items-center justify-center mb-4">
                       <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                    </div>
                    <span className="font-semibold mb-1">Dark</span>
                    <span className="text-xs text-gray-500 text-center">Always use dark mode</span>
                  </button>

                  {/* System Mode */}
                  <button onClick={() => setTheme("system")} className={`flex flex-col items-center p-6 rounded-2xl border-2 transition-all ${theme === 'system' ? 'border-black dark:border-white bg-white dark:bg-gray-900' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-transparent'}`}>
                    <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center justify-center mb-4">
                       <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                    </div>
                    <span className="font-semibold mb-1">System</span>
                    <span className="text-xs text-gray-500 text-center">Sync with device settings</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Account Tab */}
          {activeTab === "account" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
              <h2 className="text-xl font-bold mb-6">Your Account</h2>
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <Link href="/profile/edit" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                    </div>
                    <div>
                      <p className="font-semibold">Edit Profile</p>
                      <p className="text-xs text-gray-500">Change your name, username, and bio</p>
                    </div>
                  </div>
                  <span className="text-gray-400">&rarr;</span>
                </Link>
                <button className="w-full flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                    </div>
                    <div>
                      <p className="font-semibold">Change Password</p>
                      <p className="text-xs text-gray-500">Update your security credentials</p>
                    </div>
                  </div>
                  <span className="text-gray-400">&rarr;</span>
                </button>
                <button className="w-full flex items-center justify-between p-4 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 flex items-center justify-center">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </div>
                    <div>
                      <p className="font-semibold">Delete Account</p>
                      <p className="text-xs text-red-500/70">Permanently delete your account and data</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Privacy Tab */}
          {activeTab === "privacy" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
              <h2 className="text-xl font-bold mb-6">Privacy & Security</h2>
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-semibold">Private Account</p>
                    <p className="text-xs text-gray-500 max-w-xs">When your account is private, only people you approve can see your photos and videos.</p>
                  </div>
                  <Toggle enabled={privateAccount} onChange={() => setPrivateAccount(!privateAccount)} />
                </div>
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-semibold">Activity Status</p>
                    <p className="text-xs text-gray-500">Allow accounts you follow and anyone you message to see when you were last active.</p>
                  </div>
                  <Toggle enabled={activityStatus} onChange={() => setActivityStatus(!activityStatus)} />
                </div>
                <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left">
                  <span className="font-semibold">Blocked Accounts</span>
                  <span className="text-gray-400">&rarr;</span>
                </button>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === "notifications" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
              <h2 className="text-xl font-bold mb-6">Notifications</h2>
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-semibold">Pause All</p>
                    <p className="text-xs text-gray-500">Temporarily pause all notifications.</p>
                  </div>
                  <Toggle enabled={!notifications} onChange={() => setNotifications(!notifications)} />
                </div>
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-semibold">Likes & Comments</p>
                  </div>
                  <Toggle enabled={true} onChange={() => {}} />
                </div>
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-semibold">New Followers</p>
                  </div>
                  <Toggle enabled={true} onChange={() => {}} />
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">Messages</p>
                  </div>
                  <Toggle enabled={true} onChange={() => {}} />
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
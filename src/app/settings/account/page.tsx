"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";

export default function AccountSettings() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [type, setType] = useState<"personal" | "business" | null>(null);
  const [hasStore, setHasStore] = useState(false);
  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const [{ data: p }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("account_type").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      setType(p?.account_type === "business" ? "business" : "personal");
      setHasStore(!!st);
    })();
  }, [supabase]);
  const switchType = async () => {
    if (type === "personal") {
      // A business account owns a store: new accounts open one, accounts that already have one switch straight over
      if (!hasStore) return router.push("/store/create");
    } else if (!(await confirmAsk({ title: "Switch to a personal account?", body: "Your store stays, but you cannot attach products to posts until you switch back.", confirmLabel: "Switch" }))) return;
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return;
    const next = type === "personal" ? "business" : "personal";
    const { error } = await supabase.from("profiles").update({ account_type: next }).eq("id", user.id);
    if (!error) setType(next);
  };

  const signOutEverywhere = async () => {
    if (!(await confirmAsk({ title: "Log out of all devices?", body: "You will be logged out here and on every phone or computer where you are signed in.", confirmLabel: "Log out everywhere", danger: true }))) return;
    await supabase.auth.signOut({ scope: "global" });
    window.location.href = "/login";
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} className="p-1 active:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h1 className="text-xl font-bold">Account</h1>
        </div>

        <div className="max-w-2xl mx-auto p-4 space-y-4 mt-4">
          <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 p-4 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{type === "business" ? "Business account" : "Personal account"}</p>
              <p className="text-xs text-gray-500">{type === "business" ? "You own a store and can attach products to posts." : "No store needed. Switch to a business account any time to sell."}</p>
            </div>
            {type && <button onClick={switchType} className="h-9 px-4 rounded-full bg-[var(--accent)] text-white text-sm font-bold shrink-0 press">{type === "business" ? "Switch to personal" : "Switch to business"}</button>}
          </div>
          <div className="bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <Link href="/profile/edit" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
              <p className="font-semibold">Edit Profile</p>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
            <Link href="/settings/account/password" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
              <div><p className="font-semibold">Change password</p><p className="text-xs text-gray-500">Choose a new password for logging in</p></div>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
            <Link href="/settings/account/email" className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors">
              <div><p className="font-semibold">Change email</p><p className="text-xs text-gray-500">Use a different email address</p></div>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
            <button onClick={signOutEverywhere} className="w-full flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800 transition-colors text-left">
              <div><p className="font-semibold">Log out of all devices</p><p className="text-xs text-gray-500">Ends every session, including this one</p></div>
            </button>
            <Link href="/settings/data" className="w-full flex items-center justify-between p-4 text-red-600 active:bg-red-50 dark:active:bg-red-900/20 transition-colors text-left">
              <p className="font-semibold">Delete Account</p>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
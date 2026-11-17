"use client";
import { getAuthUser } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";

const ROWS: { key: string; title: string; hint: string }[] = [
  { key: "orders", title: "Orders and payments", hint: "Order updates, payouts and disputes" },
  { key: "social", title: "Likes, comments and follows", hint: "Activity on your posts and profile" },
  { key: "messages", title: "Messages", hint: "New chat messages" },
  { key: "promotions", title: "Offers and promotions", hint: "Deals from stores you follow" },
  { key: "email_orders", title: "Order emails", hint: "Send important order updates to your email" },
];

export default function NotificationSettings() {
  const router = useRouter();
  const supabase = createClient();
  const [uid, setUid] = useState<string | null>(null);
  const [s, setS] = useState<Record<string, boolean>>({ orders: true, social: true, messages: true, promotions: false, email_orders: true });
  const [saved, setSaved] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login?next=/settings/notifications");
      setUid(user.id);
      const { data } = await supabase.from("notification_settings").select("*").eq("user_id", user.id).maybeSingle();
      if (data) setS({ orders: data.orders, social: data.social, messages: data.messages, promotions: data.promotions, email_orders: data.email_orders });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async (key: string) => {
    if (!uid) return;
    const next = { ...s, [key]: !s[key] };
    setS(next);
    const { error } = await supabase.from("notification_settings").upsert({ user_id: uid, ...next, updated_at: new Date().toISOString() });
    setSaved(error ? "Could not save. Try again." : "Saved");
    if (error) setS(s);
    setTimeout(() => setSaved(""), 1500);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#16181C] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold flex-1">Notifications</h1>
          <span className="text-xs text-gray-500">{saved}</span>
        </div>
        <div className="max-w-2xl mx-auto p-4 mt-4">
          <div className="bg-white dark:bg-[#16181C] rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            {ROWS.map((r, i) => (
              <div key={r.key} className={`flex items-center justify-between gap-4 p-4 ${i < ROWS.length - 1 ? "border-b border-gray-100 dark:border-gray-800" : ""}`}>
                <div className="min-w-0"><p className="font-semibold">{r.title}</p><p className="text-xs text-gray-500">{r.hint}</p></div>
                <button onClick={() => toggle(r.key)} role="switch" aria-checked={s[r.key]} aria-label={r.title} className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors shrink-0 ${s[r.key] ? "bg-blue-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 rounded-full bg-white transition-transform ${s[r.key] ? "translate-x-5" : ""}`} /></button>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3 px-1">Order messages about money that moved are never fully silenced for safety, but turning Orders off stops the bell alerts.</p>
        </div>
      </main>
    </div>
  );
}

"use client";
import { getAuthUser } from "@/lib/auth";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import Toast from "@/components/ui/Toast";

export default function DataSettings() {
  const router = useRouter();
  const supabase = createClient();
  const [uid, setUid] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/settings/data");
    setUid(user.id);
    const { data } = await supabase.from("blocks").select("blocked_id, profiles:blocked_id ( username, display_name )").eq("blocker_id", user.id);
    setBlocked((data || []).map((b: any) => ({ id: b.blocked_id, profile: Array.isArray(b.profiles) ? b.profiles[0] : b.profiles })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  const unblock = async (id: string) => { await supabase.from("blocks").delete().eq("blocker_id", uid!).eq("blocked_id", id); setToast("Unblocked."); load(); };

  // Everything tied to this account, as one JSON file
  const download = async () => {
    if (!uid) return;
    setBusy(true);
    try {
      const pick = async (table: string, col: string) => (await supabase.from(table).select("*").eq(col, uid)).data || [];
      const [profile, posts, comments, orders, saved_addresses, reviews, follows, messages] = await Promise.all([
        pick("profiles", "id"), pick("posts", "user_id"), pick("comments", "user_id"), pick("orders", "buyer_id"),
        pick("saved_addresses", "user_id"), pick("product_reviews", "user_id"), pick("follows", "follower_id"), pick("messages", "sender_id"),
      ]);
      const [likes, saved_posts, saved_products, stock_alerts, feedback, invited_by, invited, followers, stores, notification_settings] = await Promise.all([
        pick("likes", "user_id"), pick("saves", "user_id"), pick("product_saves", "user_id"), pick("stock_alerts", "user_id"), pick("feedback", "user_id"),
        pick("referrals", "referred_id"), pick("referrals", "referrer_id"), pick("follows", "following_id"), pick("stores", "owner_id"), pick("notification_settings", "user_id"),
      ]);
      const orderIds = orders.map((o: any) => o.id);
      const items = orderIds.length ? (await supabase.from("order_items").select("*").in("order_id", orderIds)).data || [] : [];
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: profile[0] || null, posts, comments, orders, order_items: items, saved_addresses, reviews, following: follows, followers, messages_sent: messages, likes, saved_posts, saved_products, stock_alerts, support_messages: feedback, invited_by, people_i_invited: invited, stores, notification_settings }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "parrel-my-data.json";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { setToast("Could not prepare your data."); }
    setBusy(false);
  };

  const deleteAccount = async () => {
    setBusy(true);
    const res = await fetch("/api/account/delete", { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setToast(json.error || "Could not delete the account."); setBusy(false); return; }
    await supabase.auth.signOut();
    router.push("/signup");
  };

  const row = "bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 p-4";
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Data and privacy</h1>
        </div>
        <div className="max-w-2xl mx-auto p-4 mt-4 space-y-5">
          <div className={row}><p className="font-semibold">Download my data</p><p className="text-xs text-gray-500 mb-3">A file with your profile, posts, comments, orders, reviews and messages you sent.</p><button onClick={download} disabled={busy} className="h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm disabled:opacity-50">{busy ? "Preparing" : "Download"}</button></div>

          <div className={row}>
            <p className="font-semibold mb-2">Blocked accounts</p>
            {blocked.length === 0 ? <p className="text-sm text-gray-500">You have not blocked anyone.</p> : blocked.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2"><Link href={`/user/${b.profile?.username}`} className="font-semibold text-sm">@{b.profile?.username}</Link><button onClick={() => unblock(b.id)} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-xs font-semibold">Unblock</button></div>
            ))}
          </div>

          <div className={`${row} border-red-200 dark:border-red-900/50`}>
            <p className="font-semibold text-red-600">Delete my account</p>
            <p className="text-xs text-gray-500 mb-3">This permanently removes your account. You cannot delete it while you have orders in progress.</p>
            <button onClick={() => setConfirmDelete(true)} disabled={busy} className="h-11 px-6 rounded-full bg-red-600 text-white font-bold text-sm disabled:opacity-50">Delete account</button>
          </div>
        </div>
      </main>
      {confirmDelete && <ChoiceSheet title="Delete your account?" message="This cannot be undone." choices={[{ label: "Yes, delete everything", danger: true, onClick: deleteAccount }]} onClose={() => setConfirmDelete(false)} />}
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

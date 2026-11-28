"use client";
import { getAuthUser } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Toast from "@/components/ui/Toast";

export default function InviteFriends() {
  const router = useRouter();
  const supabase = createClient();
  const [username, setUsername] = useState<string | null>(null);
  const [joined, setJoined] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login?next=/settings/invite");
      const [{ data: profile }, { data: people }] = await Promise.all([
        supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
        supabase.rpc("my_referrals"),
      ]);
      setUsername(profile?.username || null);
      setJoined(people || []);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const link = username ? `${window.location.origin}/signup?ref=${username}` : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setToast("Link copied."); } catch { setToast("Could not copy. Press and hold the link to copy it."); }
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: "Join me on Parrel", text: "Shop and share fashion with me on Parrel.", url: link }); return; } catch { /* closed */ } }
    copy();
  };

  const box = "bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 p-4";
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Invite friends</h1>
        </div>
        <div className="max-w-2xl mx-auto p-4 mt-4 space-y-5">
          <div className={`${box} space-y-3`}>
            <p className="text-sm text-gray-500">Share your link. When someone signs up with it, you get a notice and they show up below.</p>
            {username ? (
              <>
                <p className="rounded-xl bg-gray-50 dark:bg-black/30 px-3 py-2.5 text-sm font-mono break-all select-all">{link}</p>
                <div className="flex gap-2">
                  <button onClick={share} className="h-11 px-6 rounded-full bg-[var(--accent)] text-white text-sm font-bold">Share</button>
                  <button onClick={copy} className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold">Copy link</button>
                </div>
              </>
            ) : <p className="text-sm text-gray-500">Set a username first, then your link appears here. <Link href="/profile/edit" className="text-blue-500 font-semibold">Edit profile</Link></p>}
          </div>

          <div>
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-1">{joined.length} {joined.length === 1 ? "person" : "people"} joined</h2>
            {joined.length === 0 ? <div className={`${box} text-sm text-gray-500`}>No one yet. Send your link to a friend to get started.</div> : (
              <div className={`${box} divide-y divide-gray-100 dark:divide-gray-800 !p-0`}>
                {joined.map((p) => (
                  <Link key={p.username} href={`/user/${p.username}`} className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="font-semibold">{p.display_name || p.username} <span className="text-gray-500 font-normal">@{p.username}</span></span>
                    <span className="text-xs text-gray-500">{new Date(p.joined).toLocaleDateString()}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

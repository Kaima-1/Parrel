"use client";
import { getAuthUser } from "@/lib/auth";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Toast from "@/components/ui/Toast";

const KINDS = [
  { key: "help", label: "I need help", hint: "A question or a problem with an order, account or payment" },
  { key: "feedback", label: "Feedback", hint: "An idea or something you would like changed" },
  { key: "bug", label: "Report a bug", hint: "Something is broken or looks wrong" },
] as const;

const STATUS: Record<string, string> = { new: "Sent", read: "Seen", resolved: "Answered" };

export default function HelpSettings() {
  const router = useRouter();
  const supabase = createClient();
  const [kind, setKind] = useState<string>("help");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/settings/help");
    const { data } = await supabase.from("feedback").select("id, kind, message, status, admin_reply, replied_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
    setMine(data || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const about = new URLSearchParams(window.location.search).get("about");
    if (about) setMessage(`${about.slice(0, 80)}: `);
  }, []);

  const send = async () => {
    const text = message.trim();
    if (text.length < 5) return setToast("Please write a little more so we can help.");
    setBusy(true);
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/settings/help");
    const { error } = await supabase.from("feedback").insert({ user_id: user.id, kind, message: text });
    setBusy(false);
    if (error) return setToast(error.message || "Could not send your message.");
    setMessage("");
    setToast("Sent. We will answer here.");
    load();
  };

  const box = "bg-white dark:bg-[#0A084B] rounded-xl border border-gray-200 dark:border-gray-800 p-4";
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Help and feedback</h1>
        </div>
        <div className="max-w-2xl mx-auto p-4 mt-4 space-y-5">
          <div className={`${box} space-y-3`}>
            <p className="text-sm"><Link href="/help" className="font-semibold text-blue-500">Read the Help centre</Link> for quick answers about orders, refunds, selling and your account.</p>
            <p className="text-sm text-gray-500">Write to the Parrel team. Buyers and sellers do not message each other directly, so if something goes wrong with an order, tell us here and we will sort it out.</p>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button key={k.key} onClick={() => setKind(k.key)} className={`h-9 px-4 rounded-full text-sm font-semibold border ${kind === k.key ? "bg-black text-white dark:bg-white dark:text-black border-transparent" : "border-gray-300 dark:border-gray-700"}`}>{k.label}</button>
              ))}
            </div>
            <p className="text-xs text-gray-500">{KINDS.find((k) => k.key === kind)?.hint}</p>
            <textarea value={message} onChange={(e) => setMessage(e.target.value.slice(0, 2000))} rows={5} placeholder="Tell us what happened" className="w-full rounded-2xl border border-gray-300 dark:border-gray-700 bg-transparent p-3 text-[16px] outline-none" />
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">{message.length} of 2000</span>
              <button onClick={send} disabled={busy} className="h-10 px-6 rounded-full bg-[var(--accent)] text-white text-sm font-bold disabled:opacity-50">{busy ? "Sending" : "Send"}</button>
            </div>
          </div>

          {mine.length > 0 && (
            <div>
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-1">Your messages</h2>
              <div className="space-y-3">
                {mine.map((m) => (
                  <div key={m.id} className={box}>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                      <span className="font-bold uppercase tracking-wider">{KINDS.find((k) => k.key === m.kind)?.label}</span>
                      <span>{new Date(m.created_at).toLocaleDateString()}</span>
                      <span className="ml-auto font-semibold">{STATUS[m.status] || m.status}</span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">{m.message}</p>
                    {m.admin_reply && <div className="mt-3 rounded-xl bg-gray-50 dark:bg-black/30 p-3"><p className="text-xs font-bold text-gray-500 mb-1">Parrel team</p><p className="text-sm whitespace-pre-wrap break-words">{m.admin_reply}</p></div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

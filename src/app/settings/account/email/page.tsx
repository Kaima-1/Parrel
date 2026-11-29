"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import Navbar from "@/components/layout/Navbar";
import { friendlyAuthError, isValidEmail } from "@/lib/validators";

export default function ChangeEmail() {
  const router = useRouter();
  const supabase = createClient();
  const [current, setCurrent] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { getAuthUser(supabase).then(({ data: { user } }) => { if (!user) router.push("/login?next=/settings/account/email"); else setCurrent(user.email || ""); }); }, [supabase, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!isValidEmail(email)) return setError("Please enter a valid email address.");
    if (email.trim().toLowerCase() === current.toLowerCase()) return setError("That is already your email address.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${window.location.origin}/auth/callback?next=/settings/account` });
    setBusy(false);
    if (err) return setError(friendlyAuthError(err.message));
    setSent(true);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Change email</h1>
        </div>
        <div className="max-w-md mx-auto p-4 mt-4 space-y-4">
          <p className="text-sm text-gray-500">Your email now: <span className="font-semibold text-gray-900 dark:text-gray-100">{current || "..."}</span></p>
          {sent ? (
            <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-green-50 dark:bg-green-900/20 p-4 text-sm text-green-800 dark:text-green-300">We sent a confirmation link to <span className="font-semibold">{email.trim()}</span>. Open it to finish the change. You may also get a message at your old address, and you may need to confirm there too. Until then your old email keeps working.</div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">New email address</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none" />
              </div>
              <button type="submit" disabled={busy} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold disabled:opacity-50">{busy ? "Sending..." : "Send confirmation link"}</button>
              {error && <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">{error}</div>}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

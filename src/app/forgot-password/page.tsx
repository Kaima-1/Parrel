"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, isValidEmail } from "@/lib/validators";

export default function ForgotPassword() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!isValidEmail(email)) return setError("Please enter a valid email address.");
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` });
    setBusy(false);
    // The same answer whether or not the address has an account, so nobody can use this page to find out who is registered
    if (err && !/not found|no user/i.test(err.message)) return setError(friendlyAuthError(err.message));
    setSent(true);
    setWait(60);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white dark:bg-black">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold mb-2">Forgot your password?</h1>
        <p className="text-gray-500 text-sm mb-6">Enter your email and we will send you a link to choose a new one.</p>
        {sent ? (
          <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-green-50 dark:bg-green-900/20 p-4 text-sm text-green-800 dark:text-green-300">
            If there is an account for <span className="font-semibold">{email.trim()}</span>, a reset link is on its way. Check your inbox and your spam folder. The link works for one hour.
          </div>
        ) : null}
        <form onSubmit={submit} className="space-y-4 mt-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" enterKeyHint="send" placeholder="you@example.com"
              className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none" />
          </div>
          <button type="submit" disabled={busy || wait > 0} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold disabled:opacity-50">
            {busy ? "Sending..." : wait > 0 ? `Send again in ${wait}s` : sent ? "Send again" : "Send reset link"}
          </button>
        </form>
        {error && <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">{error}</div>}
        <p className="mt-8 text-center text-sm text-gray-500"><Link href="/login" className="font-bold text-black dark:text-white hover:underline">Back to log in</Link></p>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import PasswordField from "@/components/ui/PasswordField";
import { checkPassword, friendlyAuthError } from "@/lib/validators";

/** The page a reset email opens. The link has already signed the person in for this one job. */
export default function ResetPassword() {
  const supabase = createClient();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setReady(!!data.session)); }, [supabase]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!checkPassword(password).ok) return setError("Choose a stronger password: at least 8 characters and not a common one.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(friendlyAuthError(err.message));
    setDone(true);
    setTimeout(() => { window.location.href = "/"; }, 1800);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white dark:bg-black">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold mb-2">Choose a new password</h1>
        {ready === null ? <p className="text-sm text-gray-500">One moment...</p> : !ready ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-gray-500">This link has expired or was already used. Ask for a new one and try again.</p>
            <Link href="/forgot-password" className="inline-block bg-black dark:bg-white text-white dark:text-black px-6 py-3 rounded-xl font-bold text-sm">Get a new link</Link>
          </div>
        ) : done ? (
          <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-green-50 dark:bg-green-900/20 p-4 text-sm text-green-800 dark:text-green-300">Your password has been changed. Taking you to Parrel...</div>
        ) : (
          <form onSubmit={submit} className="space-y-4 mt-4">
            <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" showStrength />
            <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            <button type="submit" disabled={busy} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold disabled:opacity-50">{busy ? "Saving..." : "Save new password"}</button>
            {error && <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">{error}</div>}
          </form>
        )}
      </div>
    </div>
  );
}

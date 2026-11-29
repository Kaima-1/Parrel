"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import PasswordField from "@/components/ui/PasswordField";
import Toast from "@/components/ui/Toast";
import { checkPassword, friendlyAuthError } from "@/lib/validators";

export default function ChangePassword() {
  const router = useRouter();
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!checkPassword(password).ok) return setError("Choose a stronger password: at least 8 characters and not a common one.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(/reauth/i.test(err.message) ? "For your security, please log out, log in again, then change your password." : friendlyAuthError(err.message));
    setPassword(""); setConfirm("");
    setToast("Your password has been changed.");
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Change password</h1>
        </div>
        <form onSubmit={submit} className="max-w-md mx-auto p-4 mt-4 space-y-4">
          <p className="text-sm text-gray-500">If you signed up with Google, this sets a password so you can also log in with your email.</p>
          <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" showStrength />
          <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <button type="submit" disabled={busy} className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold disabled:opacity-50">{busy ? "Saving..." : "Save new password"}</button>
          {error && <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">{error}</div>}
        </form>
      </main>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

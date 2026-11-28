"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GoogleButton from "@/components/ui/GoogleButton";

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  const supabase = createClient();

  useEffect(() => { setMounted(true); }, []);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    if (!agreed) {
      setMessage("Please accept the terms and community guidelines to continue.");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { accepted_terms_at: new Date().toISOString(), accepted_terms_version: "2026-11" } } });
      if (error) throw error;
      const next = new URLSearchParams(window.location.search).get("next") || "/";
      router.push(`/onboarding?next=${encodeURIComponent(next)}`);
    } catch (err: any) {
      setMessage(err.message || "Failed to fetch. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return (
    <div className="flex min-h-screen bg-white dark:bg-black transition-colors">
      <div className="flex-1 flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-black tracking-tighter mb-2">Parrel</h1>
            <h2 className="text-2xl font-bold">Create an account</h2>
            <p className="text-gray-500 text-sm mt-1">Start selling and socializing today.</p>
          </div>

          <GoogleButton label="Sign up with Google" />
          <div className="flex items-center gap-3 my-6 text-xs text-gray-400 uppercase tracking-wider"><span className="flex-1 h-px bg-gray-200 dark:bg-gray-800" />or<span className="flex-1 h-px bg-gray-200 dark:bg-gray-800" /></div>

          <form onSubmit={handleSignUp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all"
                placeholder="••••••••"
              />
            </div>

            <label className="flex items-start gap-3 text-sm text-gray-600 dark:text-gray-400 pt-2">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="w-5 h-5 mt-0.5 rounded shrink-0" />
              <span>I agree to the <a href="/terms" target="_blank" className="font-semibold underline">Terms of service</a>, <a href="/privacy" target="_blank" className="font-semibold underline">Privacy policy</a> and <a href="/guidelines" target="_blank" className="font-semibold underline">Community guidelines</a>.</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 mt-4"
            >
              {loading ? "Creating account..." : "Sign Up"}
            </button>
          </form>

          {message && (
            <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">
              {message}
            </div>
          )}

          <div className="mt-8 text-center text-sm text-gray-500">
            <Link href="/explore" className="font-semibold hover:underline">Continue browsing without an account</Link>
          </div>
          <div className="mt-3 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link href="/login" className="font-bold text-black dark:text-white hover:underline">
              Log in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GoogleButton from "@/components/ui/GoogleButton";
import PasswordField from "@/components/ui/PasswordField";
import { friendlyAuthError } from "@/lib/validators";

// Google sign in needs a verified domain. Set NEXT_PUBLIC_GOOGLE_AUTH=1 once it is switched on in Supabase, and the button appears.
const GOOGLE_ON = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [resent, setResent] = useState(false);
  const [lockLeft, setLockLeft] = useState(0);
  const router = useRouter();

  const supabase = createClient();

  useEffect(() => { setMounted(true); }, []);

  // After 5 wrong tries the form pauses for 30 seconds. It slows down someone guessing passwords, and it is kind to people who keep mistyping.
  useEffect(() => {
    if (lockLeft <= 0) return;
    const t = setTimeout(() => setLockLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [lockLeft]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockLeft > 0) return;
    setLoading(true);
    setMessage("");
    setNeedsConfirm(false);

    try {
      const { data: { user }, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) throw error;

      if (user) {
        const { data: profile } = await supabase.from("profiles").select("username").eq("id", user.id).single();
        
        // Force a full window reload to ensure middleware picks up the new session cookies
        const rawNext = new URLSearchParams(window.location.search).get("next") || "/";
        const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
        if (!profile || profile.username.startsWith("user_")) {
          window.location.href = `/onboarding?next=${encodeURIComponent(next)}`;
        } else {
          window.location.href = next;
        }
      }
    } catch (err: any) {
      setNeedsConfirm(/not confirmed/i.test(err?.message || ""));
      if (/invalid login/i.test(err?.message || "")) {
        const fails = Number(sessionStorage.getItem("parrel:login-fails") || "0") + 1;
        sessionStorage.setItem("parrel:login-fails", String(fails));
        if (fails >= 5) { sessionStorage.setItem("parrel:login-fails", "0"); setLockLeft(30); }
      }
      setMessage(friendlyAuthError(err?.message));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    if (error) return setMessage(friendlyAuthError(error.message));
    setResent(true);
  };

  if (!mounted) return null;

  return (
    <div className="flex min-h-screen bg-white dark:bg-black transition-colors">
      {/* Left Side - Branding (Hidden on Mobile) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-indigo-900 via-black to-black items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 bg-[url('https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center"></div>
        <div className="relative z-10 text-center">
          <h1 className="mb-4"><img src="/brand/parrel-wordmark-white.png" alt="Parrel" className="h-24 w-auto" /></h1>
          <p className="text-xl text-gray-300 font-medium max-w-md mx-auto">The social commerce platform built for modern African businesses.</p>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-8">
            <h1><img src="/brand/parrel-wordmark-burgundy.png" alt="Parrel" className="h-12 w-auto dark:hidden" /><img src="/brand/parrel-wordmark-white.png" alt="Parrel" className="h-12 w-auto hidden dark:block" /></h1>
          </div>
          
          <h2 className="text-2xl font-bold mb-2">Welcome back</h2>
          <p className="text-gray-500 mb-8 text-sm">Please enter your details to log in.</p>

          {GOOGLE_ON && (
            <>
            <GoogleButton label="Log in with Google" />
            <div className="flex items-center gap-3 my-6 text-xs text-gray-400 uppercase tracking-wider"><span className="flex-1 h-px bg-gray-200 dark:bg-gray-800" />or<span className="flex-1 h-px bg-gray-200 dark:bg-gray-800" /></div>
            </>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                enterKeyHint="next"
                className="w-full bg-gray-50 dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none transition-all"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <PasswordField label="Password" value={password} onChange={setPassword} />
              <div className="mt-2 text-right"><Link href="/forgot-password" className="text-xs font-semibold text-gray-500 hover:underline">Forgot password?</Link></div>
            </div>

            <button
              type="submit"
              disabled={loading || lockLeft > 0}
              className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 mt-2"
            >
              {lockLeft > 0 ? `Try again in ${lockLeft}s` : loading ? "Logging in..." : "Log In"}
            </button>
          </form>

          {message && (
            <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">
              {message}
              {needsConfirm && (
                <div className="mt-3">
                  {resent ? <span className="text-green-700 dark:text-green-400">A new email is on its way.</span> : <button type="button" onClick={resend} className="font-bold underline">Send the confirmation email again</button>}
                </div>
              )}
            </div>
          )}

          <div className="mt-8 text-center text-sm text-gray-500">
            <Link href="/explore" className="font-semibold hover:underline">Continue browsing without an account</Link>
          </div>
          <div className="mt-3 text-center text-sm text-gray-500">
            Don't have an account?{" "}
            <Link href="/signup" className="font-bold text-black dark:text-white hover:underline">
              Sign up
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
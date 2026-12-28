"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { FormSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { checkUsername } from "@/lib/validators";
import OnboardingFitProfile from "@/features/onboarding/OnboardingFitProfile";

const nextDestination = () => {
  const raw = new URLSearchParams(window.location.search).get("next") || "/";
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
};

export default function Onboarding() {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<"profile" | "fit">("profile");
  const router = useRouter();

  const supabase = createClient();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) {
        router.push("/login");
      } else {
        setLoading(false);
      }
    };
    checkUser();
  }, [router, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const check = checkUsername(username);
    if (!check.ok) { setMessage(check.message); setSaving(false); return; }

    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return;

    const { error } = await supabase
      .from("profiles")
      .update({ username: username.trim().toLowerCase(), display_name: displayName.trim() })
      .eq("id", user.id);

    if (error) {
      setMessage(error.code === "23505" ? "That username is already taken. Try another." : error.message || "Could not save. Please try again.");
      setSaving(false);
    } else {
      // Offer the optional fit step instead of leaving the new account straight away.
      setSaving(false);
      setStep("fit");
    }
  };

  if (loading) return <LoadingGate><FormSkeleton /></LoadingGate>;

  if (step === "fit") {
    return (
      <div className="flex min-h-screen bg-white dark:bg-black transition-colors items-center justify-center p-4">
        <OnboardingFitProfile onDone={() => router.push(nextDestination())} onSkip={() => router.push(nextDestination())} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-white dark:bg-black transition-colors items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">Step 1 of 2</p>
          <h1 className="text-3xl font-black tracking-tighter mb-2 mt-1">Complete your profile</h1>
          <p className="text-gray-500 text-sm">This is how you'll appear on Parrel.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#0A084B] p-6 md:p-8 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Username</label>
            <div className="flex rounded-xl shadow-sm">
              <span className="inline-flex items-center rounded-l-xl border border-r-0 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-black px-3 text-gray-500 text-sm">
                @
              </span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                required
                className="block w-full min-w-0 flex-1 rounded-none rounded-r-xl border border-gray-200 dark:border-gray-700 bg-transparent px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none"
                placeholder="yourhandle"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className="w-full bg-transparent border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-black dark:focus:ring-white outline-none"
              placeholder="Your Name"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-black dark:bg-white text-white dark:text-black py-3.5 rounded-xl font-bold hover:bg-gray-800 dark:hover:bg-gray-200 disabled:opacity-50 transition-colors mt-2"
          >
            {saving ? "Saving..." : "Save & Continue"}
          </button>
        </form>

        {message && (
          <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm text-center font-medium">
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
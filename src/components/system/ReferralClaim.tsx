"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

const KEY = "parrel:ref";

/** Remembers an invite link (?ref=name) and, once the person has an account, tells the server who invited them. Shows nothing. */
export default function ReferralClaim() {
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref && /^[A-Za-z0-9_.]{2,40}$/.test(ref)) localStorage.setItem(KEY, ref.toLowerCase());
    } catch { /* storage blocked */ }

    const supabase = createClient();
    let claimed = false;
    const claim = async () => {
      if (claimed) return;
      let ref: string | null = null;
      try { ref = localStorage.getItem(KEY); } catch { /* ignore */ }
      if (!ref) return;
      claimed = true;
      const { error } = await supabase.rpc("claim_referral", { p_username: ref });
      if (!error) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } } else claimed = false;
    };
    supabase.auth.getSession().then(({ data }) => { if (data.session) claim(); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { if (session) claim(); });
    return () => sub.subscription.unsubscribe();
  }, []);
  return null;
}

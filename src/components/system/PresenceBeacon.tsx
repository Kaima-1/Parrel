"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { startPresence } from "@/lib/presence";
import { bindCacheUser } from "@/lib/cache";

/** Tells Parrel this person is active while the app is open, so "Active" shows next to their name for others */
export default function PresenceBeacon() {
  useEffect(() => {
    const supabase = createClient();
    let off = false;
    const t = setTimeout(async () => {
      try {
        const { data: { user } } = await getAuthUser(supabase);
        if (!off && user) { bindCacheUser(user.id); startPresence(supabase, user.id); }
      } catch { /* not signed in */ }
    }, 1200);
    return () => { off = true; clearTimeout(t); };
  }, []);
  return null;
}

"use client";

import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

// Who is on Parrel right now. One shared realtime channel: everyone who has the app open announces themselves,
// and any page can ask whether a person is active.
let channel: any = null;
let online: Set<string> = new Set();
const EMPTY: Set<string> = new Set();
const listeners = new Set<() => void>();

export function startPresence(supabase: SupabaseClient, userId: string) {
  if (channel || typeof window === "undefined") return;
  try {
    channel = supabase.channel("parrel:online", { config: { presence: { key: userId } } });
    channel
      .on("presence", { event: "sync" }, () => {
        online = new Set(Object.keys(channel.presenceState()));
        listeners.forEach((l) => l());
      })
      .subscribe(async (status: string) => { if (status === "SUBSCRIBED") { try { await channel.track({ at: Date.now() }); } catch { /* ignore */ } } });
  } catch { channel = null; }
}

const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
/** The ids of people who are active right now */
export const useOnlineUsers = () => useSyncExternalStore(subscribe, () => online, () => EMPTY);

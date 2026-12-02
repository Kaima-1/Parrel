"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import Avatar from "@/components/ui/Avatar";
import { Group, Row, SettingsShell } from "@/components/ui/Surface";

const I = {
  cal: "M8 7V3m8 4V3M5 11h14M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  store: "M3 9l1.5-5h15L21 9M3 9v10a1 1 0 001 1h16a1 1 0 001-1V9M3 9h18M9 20v-6h6v6",
};

export default function AboutProfile() {
  const supabase = useMemo(() => createClient(), []);
  const [p, setP] = useState<any>(null);
  const [joined, setJoined] = useState("");
  const [store, setStore] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      setJoined(new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" }));
      const [{ data: prof }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("username, display_name, avatar_url, account_type").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("name").eq("owner_id", user.id).maybeSingle(),
      ]);
      setP(prof); setStore(st?.name || null);
    })();
  }, [supabase]);
  return (
    <SettingsShell title="About your profile" back="/settings/about">
      <div className="flex flex-col items-center text-center px-6 pt-4 pb-5">
        <Avatar url={p?.avatar_url} name={p?.username || "?"} size={96} ring={false} />
        <p className="mt-3 text-[20px] font-extrabold">{p?.username ? `@${p.username}` : "\u00a0"}</p>
        <p className="mt-2 text-[13.5px] text-gray-500 max-w-sm">This is the information other people can see about your account, so Parrel stays a place where you know who you are dealing with.</p>
      </div>
      <Group>
        <Row icon={I.cal} label="Date joined" hint={joined || "..."} plain />
        <Row icon={I.user} label="Account type" hint={p?.account_type === "business" ? "Business" : "Personal"} plain />
        {store && <Row icon={I.store} label="Store" hint={store} plain />}
      </Group>
    </SettingsShell>
  );
}

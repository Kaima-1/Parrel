"use client";

import { clearCache } from "@/lib/cache";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";
import { Group, Row, SettingsShell } from "@/components/ui/Surface";

const I = {
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  key: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z",
  mail: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
  shield: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  devices: "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z",
  store: "M3 9l1.5-5h15L21 9M3 9v10a1 1 0 001 1h16a1 1 0 001-1V9M3 9h18M9 20v-6h6v6",
  card: "M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z",
  ads: "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
};

/** Everything about the account in one place: profile first, then login and security, billing, preferences and deletion */
export default function AccountSettings() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  // The last known values are kept on this device, so the account type never flashes the wrong answer while it loads
  const [type, setType] = useState<"personal" | "business" | null>(() => {
    try { const v = localStorage.getItem("parrel:acct-type"); return v === "business" || v === "personal" ? v : null; } catch { return null; }
  });
  const [hasStore, setHasStore] = useState(false);
  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const [{ data: p }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("account_type").eq("id", user.id).maybeSingle(),
        supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      const t = p?.account_type === "business" ? "business" : "personal";
      setType(t);
      try { localStorage.setItem("parrel:acct-type", t); } catch { /* storage can be blocked */ }
      setHasStore(!!st);
    })();
  }, [supabase]);

  const switchType = async () => {
    if (type === "personal") {
      // A business account owns a store: new accounts open one, accounts that already have one switch straight over
      if (!hasStore) return router.push("/store/create");
    } else if (!(await confirmAsk({ title: "Switch to a personal account?", body: "Your store stays, but you cannot attach products to posts until you switch back.", confirmLabel: "Switch" }))) return;
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return;
    const next = type === "personal" ? "business" : "personal";
    const { error } = await supabase.from("profiles").update({ account_type: next }).eq("id", user.id);
    if (!error) { setType(next); try { localStorage.setItem("parrel:acct-type", next); } catch { /* storage can be blocked */ } }
  };

  const signOutEverywhere = async () => {
    if (!(await confirmAsk({ title: "Log out of all devices?", body: "You will be logged out here and on every phone or computer where you are signed in.", confirmLabel: "Log out everywhere", danger: true }))) return;
    clearCache();
    await supabase.auth.signOut({ scope: "global" });
    window.location.href = "/login";
  };

  return (
    <SettingsShell title="Manage account" sub="Profile, login, billing and preferences">
      <Group title="Profile">
        <Row icon={I.user} label="Edit profile" hint="Name, photo, username and bio" href="/profile/edit" />
      </Group>
      <Group title="Login and security">
        <Row icon={I.key} label="Change password" hint="Choose a new password for logging in" href="/settings/account/password" />
        <Row icon={I.mail} label="Change email" hint="Use a different email address" href="/settings/account/email" />
        <Row icon={I.shield} label="Privacy and security" hint="Who can see and message you" href="/settings/privacy" />
        <Row icon={I.devices} label="Log out of all devices" hint="Ends every session, including this one" onClick={signOutEverywhere} plain />
      </Group>
      <Group title="Account type">
        <div className="px-4 py-3">
          <div className="flex items-start gap-3.5">
            <span className="ui-tile"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={I.store} /></svg></span>
            <div className="min-w-0 flex-1">
              {type ? (
                <>
                  <p className="text-[15.5px] font-semibold leading-tight">{type === "business" ? "Business account" : "Personal account"}</p>
                  <p className="text-[12.5px] text-gray-500 mt-0.5 leading-snug">{type === "business" ? "You own a store and can attach products to posts." : "No store needed. Switch any time to sell."}</p>
                </>
              ) : (
                <div className="animate-pulse space-y-2 pt-0.5" aria-hidden><div className="h-4 w-36 rounded bg-gray-500/20" /><div className="h-3 w-56 max-w-full rounded bg-gray-500/15" /></div>
              )}
            </div>
          </div>
          <div className="mt-3 h-11 w-full sm:w-auto">{type && <button type="button" onClick={switchType} className="ui-btn h-11 px-6 text-sm w-full sm:w-auto">{type === "business" ? "Switch to personal" : "Switch to business"}</button>}</div>
        </div>
      </Group>
      <Group title="Subscriptions and payments">
        <Row icon={I.card} label="Billing and plans" hint="Your subscription and invoices" href="/pricing" />
        <Row icon={I.card} label="Delivery and payment" hint="Phone, addresses and cards for checkout" href="/settings/delivery" />
      </Group>
      <Group title="Preferences">
        <Row icon={I.ads} label="Ad preferences" hint="Choose what kind of promotions you see" href="/settings/ads" />
      </Group>
      <Group>
        <Row icon={I.trash} label="Delete account" hint="Export your data first if you want a copy" href="/settings/data" danger />
      </Group>
    </SettingsShell>
  );
}

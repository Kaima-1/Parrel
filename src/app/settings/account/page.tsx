"use client";

import { clearCache } from "@/lib/cache";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";
import { Group, Row, SettingsShell } from "@/components/ui/Surface";
import { Skeleton } from "@/components/ui/Skeleton";
import { USER_D, KEY_ACCOUNT_D, MAIL_ACCOUNT_D, SHIELD_D, DEVICES_ACCOUNT_D, STORE_A_D, CARD_D, ADS_ACCOUNT_D, TRASH_D } from "@/components/ui/icons";

const I = {
  user: USER_D,
  key: KEY_ACCOUNT_D,
  mail: MAIL_ACCOUNT_D,
  shield: SHIELD_D,
  devices: DEVICES_ACCOUNT_D,
  store: STORE_A_D,
  card: CARD_D,
  ads: ADS_ACCOUNT_D,
  trash: TRASH_D,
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
                <div className="space-y-2 pt-0.5" aria-hidden><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-56 max-w-full" /></div>
              )}
            </div>
          </div>
          <div className="mt-3 h-11 w-full sm:w-auto">{type && <button type="button" onClick={switchType} className="ui-btn h-11 px-6 text-sm w-full sm:w-auto">{type === "business" ? "Switch to personal" : "Switch to business"}</button>}</div>
        </div>
      </Group>
      <Group title="Login and security">
        <Row icon={I.key} label="Change password" hint="Choose a new password for logging in" href="/settings/account/password" />
        <Row icon={I.mail} label="Change email" hint="Use a different email address" href="/settings/account/email" />
        <Row icon={I.shield} label="Privacy and security" hint="Who can see and message you" href="/settings/privacy" />
        <Row icon={I.devices} label="Log out of all devices" hint="Ends every session, including this one" onClick={signOutEverywhere} plain />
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

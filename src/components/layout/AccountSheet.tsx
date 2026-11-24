"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { clearCache } from "@/lib/cache";
import { clearLocalSession, listAccounts, removeAccount, saveAccount, SavedAccount } from "@/lib/accounts";

// The signed in account id is remembered here so the sheet can draw its final layout on the very first frame
let knownMeId: string | null = null;

/** Keeps this device's list of signed in accounts fresh (tokens change when they refresh). Mount once. */
export function AccountSync() {
  const supabase = useMemo(() => createClient(), []);
  useEffect(() => {
    let alive = true;
    const keep = async (session: any) => {
      if (!session?.user || !alive) return;
      knownMeId = session.user.id;
      const { data } = await supabase.from("profiles").select("username, display_name, avatar_url").eq("id", session.user.id).maybeSingle();
      if (!alive || !data?.username) return;
      saveAccount({ id: session.user.id, username: data.username, display_name: data.display_name, avatar_url: data.avatar_url, email: session.user.email, access_token: session.access_token, refresh_token: session.refresh_token });
    };
    supabase.auth.getSession().then(({ data }) => keep(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { keep(session); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [supabase]);
  return null;
}

interface Props {
  /** menu: the account card, switch list, settings and log out. logout: straight to the confirmation. */
  mode?: "menu" | "logout";
  onClose: () => void;
}

export default function AccountSheet({ mode = "menu", onClose }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => listAccounts());
  const [meId, setMeId] = useState<string | null>(knownMeId);
  const [confirming, setConfirming] = useState(mode === "logout");
  const [busy, setBusy] = useState("");
  const [switching, setSwitching] = useState<SavedAccount | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (knownMeId) return;
    supabase.auth.getSession().then(({ data }) => { knownMeId = data.session?.user?.id || null; setMeId(knownMeId); });
  }, [supabase]);

  const current = accounts.find((a) => a.id === meId);
  const others = accounts.filter((a) => a.id !== meId);

  const switchTo = async (acc: SavedAccount) => {
    setBusy(acc.id);
    setError("");
    // A full screen cover goes up first, so the page behind never flashes half switched
    setSwitching(acc);
    const { error: err } = await supabase.auth.setSession({ access_token: acc.access_token, refresh_token: acc.refresh_token });
    if (err) {
      removeAccount(acc.id);
      setAccounts(listAccounts());
      setBusy("");
      setSwitching(null);
      setError(`@${acc.username}'s login expired. Add the account again to switch to it.`);
      return;
    }
    clearCache();
    window.location.replace("/");
  };

  const addAccount = () => {
    setBusy("add");
    clearLocalSession();
    window.location.href = "/login?add=1";
  };

  const logout = async () => {
    setBusy("logout");
    if (meId) removeAccount(meId);
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = "/login";
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <>
    {switching && (
      <div className="fixed inset-0 z-[700] bg-[var(--app-bg)] flex flex-col items-center justify-center gap-4 anim-fade" role="status" aria-live="polite">
        <Avatar url={switching.avatar_url} name={switching.username} size={84} ring={false} />
        <p className="text-[17px] font-extrabold">Switching to @{switching.username}</p>
        <span className="w-6 h-6 rounded-full border-[3px] border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    )}
    <div className="fixed inset-0 z-[200] flex items-end md:items-center justify-center">
      <div onClick={onClose} className="absolute inset-0 scrim anim-fade" />
      <div className="relative w-full md:w-[380px] max-h-[56dvh] md:max-h-[520px] overflow-y-auto overscroll-contain bg-[var(--app-bg)] border border-[var(--glass-line)] rounded-t-[24px] md:rounded-3xl pb-[max(0.75rem,env(safe-area-inset-bottom))] anim-sheet-calm md:anim-pop">
        <div className="md:hidden mx-auto mt-2 mb-0.5 h-1 w-9 rounded-full bg-gray-300 dark:bg-gray-700" />

        {confirming ? (
          <div className="px-4 pt-4 pb-2">
            <div className="rounded-2xl overflow-hidden bg-black/[0.04] dark:bg-white/[0.07]">
              <div className="px-5 py-4 text-center">
                <p className="text-[15px] font-bold">Log out{current ? ` of @${current.username}` : ""}?</p>
                <p className="text-[13px] text-gray-500 mt-0.5">{others.length > 0 ? "You can switch to your other account any time." : "You will need to log in again."}</p>
              </div>
              <button onClick={logout} disabled={busy === "logout"} className="w-full h-12 border-t border-[var(--glass-line)] text-[17px] font-semibold text-red-500 active:bg-black/5 dark:active:bg-white/10 disabled:opacity-60">{busy === "logout" ? "Logging out..." : "Log out"}</button>
            </div>
            <button onClick={mode === "logout" ? onClose : () => setConfirming(false)} className="mt-2 w-full h-12 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] text-[17px] font-semibold active:bg-black/10 dark:active:bg-white/15">Cancel</button>
          </div>
        ) : (
          <div className="px-4 pt-2 pb-2">
            {/* Current account */}
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/5">
              <div className="rounded-full ring-2 ring-blue-500 ring-offset-2 ring-offset-transparent"><Avatar url={current?.avatar_url} name={current?.username} size={40} ring={false} /></div>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-[15px] truncate">{current?.display_name || current?.username || "You"}</p>
                <p className="text-xs text-gray-500 truncate">{current ? `@${current.username}` : ""}</p>
              </div>
              <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-blue-500/15 text-blue-500">Active</span>
            </div>

            {/* Other accounts */}
            <p className="mt-3 mb-1 px-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">Switch account</p>
            <div className="space-y-1">
              {others.map((a) => (
                <button key={a.id} onClick={() => switchTo(a)} disabled={!!busy} className="w-full flex items-center gap-3 p-1.5 rounded-2xl hover:bg-black/5 dark:hover:bg-white/5 active:bg-black/5 dark:active:bg-white/10 text-left disabled:opacity-60 press">
                  <Avatar url={a.avatar_url} name={a.username} size={36} ring={false} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{a.display_name || a.username}</p>
                    <p className="text-xs text-gray-500 truncate">@{a.username}</p>
                  </div>
                  <span className="text-sm font-semibold text-blue-500">{busy === a.id ? "Switching..." : "Switch"}</span>
                </button>
              ))}
              <button onClick={addAccount} disabled={!!busy} className="w-full flex items-center gap-3 p-1.5 rounded-2xl hover:bg-black/5 dark:hover:bg-white/5 text-left disabled:opacity-60 press">
                <div className="w-9 h-9 rounded-full border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center text-gray-500">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 6v12m6-6H6" /></svg>
                </div>
                <div className="flex-1"><p className="font-bold text-sm">Add another account</p></div>
              </button>
            </div>
            {error && <p className="mt-3 text-sm text-red-500 px-1">{error}</p>}

            <div className="mt-2 pt-1.5 border-t border-[var(--glass-line)]">
              <button onClick={() => setConfirming(true)} className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-red-50 dark:hover:bg-red-500/10 text-red-500 font-semibold text-sm text-left press">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                Log out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </>,
    document.body
  );
}

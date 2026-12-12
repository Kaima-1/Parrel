import { readJson, writeJson } from "@/lib/storage";

// Accounts this device has signed in to, so the person can switch without typing a password again.
// Stored on this device only.
const KEY = "parrel:accounts";

export interface SavedAccount {
  id: string;
  username: string;
  display_name?: string | null;
  avatar_url?: string | null;
  email?: string | null;
  access_token: string;
  refresh_token: string;
}

export function listAccounts(): SavedAccount[] {
  return readJson<SavedAccount[]>("local", KEY, []);
}

function write(list: SavedAccount[]) {
  writeJson("local", KEY, list);
}

export function saveAccount(acc: SavedAccount) {
  const rest = listAccounts().filter((a) => a.id !== acc.id);
  write([acc, ...rest].slice(0, 5));
}

export function removeAccount(id: string) {
  write(listAccounts().filter((a) => a.id !== id));
}

/** Signs this browser out locally without touching the server session, so saved accounts stay switchable. */
export function clearLocalSession() {
  try {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0].trim();
      if (name.startsWith("sb-")) document.cookie = `${name}=; Max-Age=0; path=/`;
    });
    Object.keys(window.localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => window.localStorage.removeItem(k));
  } catch { /* ignore */ }
}

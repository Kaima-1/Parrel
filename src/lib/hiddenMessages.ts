import { readJson, writeJson } from "@/lib/storage";

// Messages a person deleted "for me". They are remembered on this device straight away and, when the
// hidden_messages table exists (see supabase/migrations/071_hidden_messages.sql), on the account too.
const key = (uid: string) => `parrel:hidden-msgs:${uid}`;

export function loadHiddenLocal(uid: string): string[] {
  return readJson<string[]>("local", key(uid), []);
}
export function saveHiddenLocal(uid: string, ids: string[]) {
  writeJson("local", key(uid), Array.from(new Set([...loadHiddenLocal(uid), ...ids])).slice(-2000));
}
export function removeHiddenLocal(uid: string, ids: string[]) {
  writeJson("local", key(uid), loadHiddenLocal(uid).filter((i) => !ids.includes(i)));
}

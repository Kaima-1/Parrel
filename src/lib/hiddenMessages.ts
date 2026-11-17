// Messages a person deleted "for me". They are remembered on this device straight away and, when the
// hidden_messages table exists (see supabase/migrations/071_hidden_messages.sql), on the account too.
const key = (uid: string) => `parrel:hidden-msgs:${uid}`;

export function loadHiddenLocal(uid: string): string[] {
  try { return JSON.parse(localStorage.getItem(key(uid)) || "[]"); } catch { return []; }
}
export function saveHiddenLocal(uid: string, ids: string[]) {
  try { localStorage.setItem(key(uid), JSON.stringify(Array.from(new Set([...loadHiddenLocal(uid), ...ids])).slice(-2000))); } catch { /* storage unavailable */ }
}
export function removeHiddenLocal(uid: string, ids: string[]) {
  try { localStorage.setItem(key(uid), JSON.stringify(loadHiddenLocal(uid).filter((i) => !ids.includes(i)))); } catch { /* storage unavailable */ }
}

/** Where to send a guest who tries to do something that needs an account, and back again afterwards. */
export function loginUrl(next?: string): string {
  const target = next ?? (typeof window !== "undefined" ? window.location.pathname + window.location.search : "/");
  return `/login?next=${encodeURIComponent(target)}`;
}

let sessionPromise: Promise<{ data: { user: any | null } }> | null = null;
let listening = false;

/**
 * The signed-in user, read from the session already stored on this device.
 * It does not call the server, so it answers in a millisecond instead of waiting on the network.
 * Every page that used auth.getUser() shares this one answer. Data is still protected by the database rules.
 */
export function getAuthUser(supabase: any): Promise<{ data: { user: any | null } }> {
  if (!listening && typeof window !== "undefined") {
    listening = true;
    supabase.auth.onAuthStateChange(() => { sessionPromise = null; });
  }
  if (!sessionPromise) {
    sessionPromise = supabase.auth.getSession()
      .then(({ data }: any) => ({ data: { user: data?.session?.user ?? null } }))
      .catch(() => { sessionPromise = null; return { data: { user: null } }; });
  }
  return sessionPromise!;
}

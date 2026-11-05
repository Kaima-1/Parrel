/** Where to send a guest who tries to do something that needs an account, and back again afterwards. */
export function loginUrl(next?: string): string {
  const target = next ?? (typeof window !== "undefined" ? window.location.pathname + window.location.search : "/");
  return `/login?next=${encodeURIComponent(target)}`;
}

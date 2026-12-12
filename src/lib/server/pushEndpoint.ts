/** The browser push services. The server sends a POST to whatever address is stored, so an unknown host is refused. */
const HOSTS = new Set(["fcm.googleapis.com", "web.push.apple.com", "updates.push.services.mozilla.com", "push.services.mozilla.com"]);
const SUFFIXES = [".notify.windows.com", ".push.apple.com", ".push.services.mozilla.com"];

export function isAllowedPushEndpoint(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    return HOSTS.has(host) || SUFFIXES.some((s) => host.endsWith(s));
  } catch {
    return false;
  }
}

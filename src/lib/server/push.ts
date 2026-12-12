import "server-only";
import * as webpush from "web-push";
import { serviceClient } from "@/lib/server/service";
import { isAllowedPushEndpoint } from "@/lib/server/pushEndpoint";

export const pushConfigured = () => !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@parrel.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  ready = true;
}

/**
 * Sends the alerts waiting in push_queue. The database decides who gets an alert (triggers on messages and notifications),
 * this only delivers them. Safe to call as often as you like: each alert is claimed once, and a dead device is removed.
 */
export async function flushPushQueue(limit = 50) {
  if (!pushConfigured()) return { sent: 0, total: 0, note: "Push keys are not set" };
  setup();
  const svc = serviceClient();
  const { data: batch, error } = await svc.rpc("claim_push_batch", { p_limit: limit });
  if (error) throw new Error(error.message);
  const items = (batch as any[]) || [];
  if (items.length === 0) return { sent: 0, total: 0 };

  const userIds = [...new Set(items.map((i) => i.user_id as string))];
  const { data: subs } = await svc.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds);
  const byUser = new Map<string, any[]>();
  (subs || []).forEach((s: any) => byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]));

  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    items.map(async (item) => {
      const targets = byUser.get(item.user_id) || [];
      const payload = JSON.stringify({ title: item.title, body: item.body, url: item.url, tag: item.tag });
      let ok = 0;
      let transient = 0;
      await Promise.all(
        targets.map(async (s) => {
          // Rows saved before the subscribe check existed must not send the server to an internal address
          if (!isAllowedPushEndpoint(s.endpoint)) { dead.push(s.id); return; }
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" });
            ok++;
          } catch (err: any) {
            if (err?.statusCode === 404 || err?.statusCode === 410) dead.push(s.id);
            else transient++;
          }
        })
      );
      // Done when it reached a device, when there is nobody to send to, or when every failure was a dead device. Otherwise it is retried (up to 3 times).
      if (ok > 0 || transient === 0) {
        await svc.from("push_queue").update({ sent_at: new Date().toISOString() }).eq("id", item.id);
        if (ok > 0) sent++;
      }
    })
  );
  if (dead.length) await svc.from("push_subscriptions").delete().in("id", dead);
  return { sent, total: items.length };
}

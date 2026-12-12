import "server-only";
import { serviceClient } from "@/lib/server/service";

/** Emails go out through Resend. Without RESEND_API_KEY and EMAIL_FROM nothing is sent and nothing is claimed. */
export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function render(message: string, url: string) {
  const text = `${message}\n\nOpen it: ${url}\n\nYou can turn these emails off in Settings, Notifications.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${esc(message)}</p>
<p style="margin:0 0 24px"><a href="${esc(url)}" style="background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">Open on Parrel</a></p>
<p style="font-size:12px;color:#777;margin:0">You can turn these emails off in Settings, Notifications.</p></div>`;
  return { text, html };
}

/** Sends the next batch of order and account emails. Called from the maintenance job every few minutes. */
export async function flushEmailQueue(limit = 20): Promise<{ sent: number; failed: number }> {
  if (!emailConfigured()) return { sent: 0, failed: 0 };
  const svc = serviceClient();
  const { data, error } = await svc.rpc("claim_email_batch", { p_limit: limit });
  if (error) throw error;
  const rows: { id: string; email: string; message: string; link: string | null }[] = data || [];
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const failedIds: string[] = [];
  let sent = 0;
  for (const r of rows) {
    const url = `${site}${r.link && r.link.startsWith("/") ? r.link : "/"}`;
    const { text, html } = render(r.message, url);
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [r.email], subject: `Parrel: ${r.message.slice(0, 80)}`, html, text }),
      });
      if (res.ok) sent++; else failedIds.push(r.id);
    } catch { failedIds.push(r.id); }
  }
  if (failedIds.length > 0) await svc.rpc("release_email_claims", { p_ids: failedIds });
  return { sent, failed: failedIds.length };
}

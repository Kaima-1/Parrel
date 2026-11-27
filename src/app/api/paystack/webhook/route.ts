import crypto from "crypto";
import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/server/service";
import { flushPushQueue } from "@/lib/server/push";

/**
 * Paystack tells us here that money moved. This is the only thing that marks an order paid.
 * The signature is checked first, duplicates are ignored by the database, and the amount must match.
 */
export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";
  const expected = crypto.createHmac("sha512", secret).update(raw).digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: "Bad signature" }, { status: 401 });

  let event: any;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Bad body" }, { status: 400 }); }
  const svc = serviceClient();
  const data = event.data || {};

  try {
    if (event.event === "charge.success") {
      if (data.currency && data.currency !== "NGN") return NextResponse.json({ ok: true, ignored: "currency" });
      const planCode = data.plan?.plan_code || null;
      const isSubscription = data.metadata?.kind === "subscription" || !!planCode;
      const { data: result, error } = isSubscription
        ? await svc.rpc("record_subscription_charge", { p_ref: data.reference, p_amount: data.amount, p_provider_id: String(data.id ?? ""), p_plan_code: planCode, p_email: data.customer?.email ?? null, p_raw: data })
        : await svc.rpc("mark_checkout_paid", { p_ref: data.reference, p_amount: data.amount, p_provider_id: String(data.id ?? ""), p_raw: data });
      if (error) throw error;
      if (result && result.ok === false) console.error("Paystack webhook not applied:", result);
    } else if (event.event === "subscription.create") {
      const { error } = await svc.rpc("save_subscription_code", { p_email: data.customer?.email ?? null, p_plan_code: data.plan?.plan_code ?? null, p_code: data.subscription_code, p_token: data.email_token ?? null });
      if (error) throw error;
    } else if (event.event === "subscription.disable" || event.event === "subscription.not_renew") {
      const { error } = await svc.rpc("end_subscription", { p_code: data.subscription_code, p_mode: event.event === "subscription.disable" ? "disable" : "not_renew" });
      if (error) throw error;
    } else if (event.event === "invoice.payment_failed") {
      const { error } = await svc.rpc("end_subscription", { p_code: data.subscription?.subscription_code, p_mode: "failed" });
      if (error) throw error;
    } else if (event.event === "transfer.success") {
      await svc.rpc("mark_payout_result", { p_reference: data.reference, p_success: true, p_transfer_code: data.transfer_code ?? null, p_reason: null });
    } else if (event.event === "transfer.failed" || event.event === "transfer.reversed") {
      await svc.rpc("mark_payout_result", { p_reference: data.reference, p_success: false, p_transfer_code: data.transfer_code ?? null, p_reason: data.reason || "The bank rejected the transfer." });
    }
  } catch (err) {
    console.error("Paystack webhook failed:", err);
    // A 500 makes Paystack retry later, which is what we want for a temporary database problem
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  await flushPushQueue().catch(() => {});
  return NextResponse.json({ ok: true });
}

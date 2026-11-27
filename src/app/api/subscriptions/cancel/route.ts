import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";
import { serviceClient, serviceConfigured } from "@/lib/server/service";

/** Stops future charges. The plan stays active until the period that was already paid for ends. */
export async function POST() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!paystackConfigured() || !serviceConfigured()) return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });

  const { data: sub } = await supabase.from("user_subscriptions").select("paystack_subscription_code, paystack_email_token").eq("user_id", user.id).maybeSingle();
  if (!sub?.paystack_subscription_code || !sub?.paystack_email_token) return NextResponse.json({ error: "There is no active subscription to cancel." }, { status: 404 });

  try {
    await paystackFetch("/subscription/disable", { method: "POST", body: JSON.stringify({ code: sub.paystack_subscription_code, token: sub.paystack_email_token }) });
    await serviceClient().rpc("end_subscription", { p_code: sub.paystack_subscription_code, p_mode: "disable" });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || "Could not cancel the subscription.") }, { status: 502 });
  }
}

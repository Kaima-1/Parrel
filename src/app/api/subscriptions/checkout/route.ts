import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";
import { serviceClient, serviceConfigured, siteOrigin } from "@/lib/server/service";

/** Starts a Paystack subscription payment for a plan and returns the page to send the person to. The plan only changes when the webhook confirms payment. */
export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const planId = String(body.planId || "");
  if (!planId) return NextResponse.json({ error: "Missing plan." }, { status: 400 });
  if (!paystackConfigured() || !serviceConfigured()) return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });

  const svc = serviceClient();
  const { data: plan } = await svc.from("plans").select("*").eq("id", planId).maybeSingle();
  if (!plan) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (!plan.price || plan.price <= 0) return NextResponse.json({ error: "This plan does not need a payment." }, { status: 400 });

  try {
    // The Paystack plan is created the first time someone subscribes, then reused
    let planCode: string | null = plan.paystack_plan_code;
    if (!planCode) {
      const made: any = await paystackFetch("/plan", {
        method: "POST",
        body: JSON.stringify({ name: `Parrel ${plan.name}`, amount: plan.price, interval: "monthly", currency: "NGN" }),
      });
      planCode = made.data.plan_code as string;
      await svc.from("plans").update({ paystack_plan_code: planCode }).eq("id", plan.id);
    }

    const reference = `sub_${user.id.slice(0, 8)}_${Date.now()}`;
    const { error: insErr } = await svc.from("subscription_payments").insert({
      user_id: user.id, plan_name: plan.name, plan_id: String(plan.id), reference, amount: plan.price, status: "pending",
    });
    if (insErr) throw insErr;

    const res: any = await paystackFetch("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: user.email,
        amount: plan.price,
        currency: "NGN",
        plan: planCode,
        reference,
        callback_url: `${siteOrigin(req)}/dashboard/plan?ref=${encodeURIComponent(reference)}`,
        metadata: { kind: "subscription", user_id: user.id, plan_id: String(plan.id) },
      }),
    });
    return NextResponse.json({ url: res.data.authorization_url });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || "Could not start the payment.") }, { status: 502 });
  }
}

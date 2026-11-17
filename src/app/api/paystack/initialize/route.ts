import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";
import { serviceClient, serviceConfigured, siteOrigin } from "@/lib/server/service";

/** Starts a Paystack payment for every unpaid order of one checkout, and returns the page to send the buyer to. */
export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const ref = String(body.checkoutRef || "");
  if (!ref) return NextResponse.json({ error: "Missing checkout reference." }, { status: 400 });

  const { data: payment } = await supabase.from("payments").select("*").eq("reference", ref).eq("user_id", user.id).maybeSingle();
  if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  if (payment.status === "paid") return NextResponse.json({ paid: true });

  const { data: orders } = await supabase.from("orders").select("id, status, total").eq("checkout_ref", ref).eq("buyer_id", user.id);
  const open = (orders || []).filter((o: any) => o.status === "pending_payment");
  if (open.length === 0) return NextResponse.json({ error: "These orders are no longer waiting for payment." }, { status: 409 });
  const amount = open.reduce((n: number, o: any) => n + o.total, 0);
  if (amount !== payment.amount) return NextResponse.json({ error: "The order total changed. Please place the order again." }, { status: 409 });

  if (!paystackConfigured()) return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });

  // A payment page that was already created for this checkout is reused, because Paystack refuses a second one with the same reference
  const saved = (payment.raw as any)?.authorization_url;
  if (saved) return NextResponse.json({ url: saved });

  try {
    const res: any = await paystackFetch("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: user.email,
        amount,
        currency: "NGN",
        reference: ref,
        callback_url: `${siteOrigin(req)}/checkout/return?ref=${encodeURIComponent(ref)}`,
        metadata: { user_id: user.id },
      }),
    });
    if (serviceConfigured()) await serviceClient().from("payments").update({ raw: { authorization_url: res.data.authorization_url, access_code: res.data.access_code } }).eq("reference", ref);
    return NextResponse.json({ url: res.data.authorization_url });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || "Could not start the payment.") }, { status: 502 });
  }
}

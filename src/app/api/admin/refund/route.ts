import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

/** An admin sends a pending refund. With Paystack on, the money is returned to the buyer's card, then the ledger is updated. */
export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return NextResponse.json({ error: "Admins only." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const orderId = String(body.orderId || "");
  const { data: order } = await supabase.from("orders").select("id, total, checkout_ref").eq("id", orderId).maybeSingle();
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  let providerRef = "manual";
  if (paystackConfigured() && order.checkout_ref) {
    const { data: payment } = await supabase.from("payments").select("provider, status").eq("reference", order.checkout_ref).maybeSingle();
    if (payment?.provider === "paystack" && payment.status === "paid") {
      try {
        const res: any = await paystackFetch("/refund", { method: "POST", body: JSON.stringify({ transaction: order.checkout_ref, amount: order.total }) });
        providerRef = String(res?.data?.id ?? "paystack");
      } catch (err: any) {
        return NextResponse.json({ error: String(err?.message || "Paystack refused the refund.") }, { status: 502 });
      }
    }
  }
  const { error } = await supabase.rpc("admin_complete_refund", { p_order: orderId, p_provider_ref: providerRef });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

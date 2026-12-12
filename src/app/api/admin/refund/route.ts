import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

/** An admin sends a pending refund. With Paystack on, the money is returned to the buyer's card, then the ledger is updated. */
export async function POST(req: Request) {
  const { supabase, error } = await requireAdmin();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const orderId = String(body.orderId || "");
  const { data: order } = await supabase.from("orders").select("id, total, checkout_ref, status").eq("id", orderId).maybeSingle();
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  // A repeated click or a retry after the database caught up must not refund the buyer twice
  const { data: refund } = await supabase.from("refunds").select("status").eq("order_id", orderId).maybeSingle();
  if (order.status === "refunded" || refund?.status === "processed") return NextResponse.json({ ok: true, alreadyProcessed: true });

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
  const { error: rpcError } = await supabase.rpc("admin_complete_refund", { p_order: orderId, p_provider_ref: providerRef });
  if (rpcError) return NextResponse.json({ error: rpcError.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

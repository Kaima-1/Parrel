"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { OrdersSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { addToLocalCart } from "@/lib/cart";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import BottomSheet from "@/components/ui/BottomSheet";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import Toast from "@/components/ui/Toast";
import DropdownSelect from "@/components/ui/DropdownSelect";
import { formatPrice } from "@/lib/format";
import { uploadMedia } from "@/lib/social";
import {
  DISPUTE_LABEL, DISPUTE_REASONS, STATUS_BADGE, STATUS_LABEL, TIMELINE,
  buyerCanCancel, buyerCanComplete, buyerCanConfirmDelivery, buyerCanDispute, buyerCanReview, orderNumber, transitionOrder,
} from "@/lib/orders";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [me, setMe] = useState<any>(null);
  const [order, setOrder] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [dispute, setDispute] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [confirm, setConfirm] = useState<null | "cancel" | "complete" | "delivered">(null);
  const [disputing, setDisputing] = useState(false);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push(`/login?next=/orders/${id}`);
    setMe(user);
    const { data } = await supabase
      .from("orders")
      .select("*, stores:store_id ( id, name, handle, owner_id ), order_items ( id, product_id, variant_id, title, image_url, quantity, unit_price, variant_name )")
      .eq("id", id)
      .maybeSingle();
    if (!data || data.buyer_id !== user.id) { setOrder(null); setLoading(false); return; }
    setOrder({ ...data, stores: Array.isArray(data.stores) ? data.stores[0] : data.stores });
    const [{ data: ev }, { data: dp }] = await Promise.all([
      supabase.from("order_events").select("*").eq("order_id", id).order("created_at"),
      supabase.from("disputes").select("*").eq("order_id", id).order("created_at", { ascending: false }).limit(1),
    ]);
    setEvents(ev || []);
    setDispute(dp?.[0] || null);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // The page follows the order live, so a seller marking it shipped shows up without a refresh
  useEffect(() => {
    const channel = supabase.channel(`order-${id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, () => load()).subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = async (next: "cancelled" | "delivered" | "completed", note?: string) => {
    setBusy(true);
    try {
      await transitionOrder(supabase, id, next, { note });
      setToast(next === "cancelled" ? "Order cancelled." : next === "delivered" ? "Delivery confirmed." : "Order completed.");
      await load();
    } catch (e: any) {
      setToast(e.message || "Could not update the order.");
    }
    setBusy(false);
  };

  const payNow = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/paystack/initialize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checkoutRef: order.checkout_ref }) });
      const json = await res.json();
      if (json.url) { window.location.href = json.url; return; }
      setToast(json.error || "Could not start the payment.");
    } catch { setToast("Could not start the payment."); }
    setBusy(false);
  };

  if (loading) return <LoadingGate><OrdersSkeleton /></LoadingGate>;
  if (!order) return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100"><Navbar />
      <main className="flex-1 p-8 flex items-center justify-center text-center"><div><p className="font-bold text-lg mb-2">Order not found</p><Link href="/orders" className="text-blue-500 font-semibold">Back to My orders</Link></div></main>
    </div>
  );

  const status: string = order.status;
  const stepIndex = TIMELINE.indexOf(status as any);
  const off = ["cancelled", "refund_requested", "refunded"].includes(status);
  const buyAgain = () => {
    for (const i of order.order_items || []) {
      if (!i.product_id) continue;
      addToLocalCart({
        product: { id: i.product_id, title: i.title || "Product", price: i.unit_price, image_url: i.image_url },
        variant: i.variant_id ? { id: i.variant_id, name: i.variant_name || "", price: i.unit_price, image_url: i.image_url } : null,
        quantity: i.quantity,
        silent: true,
      });
    }
    router.push("/cart");
  };
  const subtotal = (order.order_items || []).reduce((n: number, i: any) => n + i.unit_price * i.quantity, 0);
  const dateOf = (s: string) => events.filter((e) => e.status === s).slice(-1)[0]?.created_at;
  const fmt = (d?: string) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
  const card = "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl";

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-28 md:pb-8">
        <div className="w-full max-w-3xl mx-auto space-y-4">
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-gray-400">
            <Link href="/orders" className="hover:text-gray-900 dark:hover:text-white">My orders</Link><span>/</span><span className="text-gray-900 dark:text-white">{orderNumber(order)}</span>
          </div>

          <div className={`${card} p-5`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-black flex items-center gap-2 flex-wrap">Order {orderNumber(order)}<button onClick={() => { navigator.clipboard?.writeText(orderNumber(order)).then(() => setToast("Order number copied")).catch(() => {}); }} aria-label="Copy order number" className="text-xs font-semibold text-blue-500 border border-blue-500/40 rounded-full px-2.5 py-0.5">Copy</button></h1>
                <p className="text-sm text-gray-500">Placed {new Date(order.created_at).toLocaleDateString()} · {order.stores?.name}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0 ${STATUS_BADGE[status] || ""}`}>{STATUS_LABEL[status] || status}</span>
            </div>

            {!off && status !== "pending_payment" && (
              <ol className="grid grid-cols-5 gap-1 mt-6">
                {TIMELINE.map((s, i) => (
                  <li key={s} className="flex flex-col items-center text-center min-w-0">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${i <= stepIndex ? "bg-green-500 text-white" : "bg-gray-200 dark:bg-gray-800 text-gray-500"}`}>{i <= stepIndex ? "✓" : i + 1}</span>
                    <span className={`text-[11px] mt-1.5 font-semibold ${i <= stepIndex ? "" : "text-gray-400"}`}>{STATUS_LABEL[s]}</span>
                    <span className="text-[10px] text-gray-400 hidden sm:block">{fmt(dateOf(s))}</span>
                  </li>
                ))}
              </ol>
            )}

            {status === "pending_payment" && <p className="mt-4 text-sm text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 rounded-2xl p-3">This order is waiting for payment. Unpaid orders are cancelled after 30 minutes.</p>}
            {status === "shipped" && <p className="mt-4 text-sm bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-2xl p-3">Your order is on its way. Tap Confirm delivery when it arrives. If you do nothing, it completes by itself 7 days after it shipped.</p>}
            {status === "cancelled" && order.cancel_reason && <p className="mt-4 text-sm bg-red-50 dark:bg-red-900/20 text-red-600 rounded-2xl p-3">Cancelled{order.cancelled_by ? ` by ${order.cancelled_by}` : ""}: {order.cancel_reason}</p>}

            {(order.tracking_text || order.tracking_url) && (
              <div className="mt-4 rounded-2xl bg-gray-50 dark:bg-black/30 p-3 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Tracking</p>
                {order.tracking_text && <p className="break-words">{order.tracking_text}</p>}
                {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="text-blue-500 font-semibold break-all">Open tracking link</a>}
              </div>
            )}

            <div className="flex flex-wrap gap-2 mt-5">
              {status === "pending_payment" && <button onClick={payNow} disabled={busy} className="h-11 px-6 rounded-full bg-blue-600 text-white font-bold text-sm disabled:opacity-50">Pay now</button>}
              {buyerCanConfirmDelivery(status) && <button onClick={() => setConfirm("delivered")} disabled={busy} className="h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm disabled:opacity-50">Confirm delivery</button>}
              {buyerCanComplete(status) && <button onClick={() => setConfirm("complete")} disabled={busy} className="h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm disabled:opacity-50">Everything is fine, complete order</button>}
              {buyerCanDispute(status, order.completed_at) && !dispute?.status?.startsWith?.("resolved") && !(dispute && ["open", "seller_responded"].includes(dispute.status)) && (
                <button onClick={() => setDisputing(true)} className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm">Report a problem</button>
              )}
              {status !== "pending_payment" && <Link href={`/orders/${order.id}/print`} className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm flex items-center">Receipt</Link>}
              {(status === "delivered" || status === "completed") && (
                <button onClick={buyAgain} className="h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm">Buy again</button>
              )}
              <Link href={`/settings/help?about=${encodeURIComponent(`Order ${orderNumber(order)}`)}`} className="h-11 px-6 rounded-full border border-gray-300 dark:border-gray-700 font-semibold text-sm flex items-center">Get help with this order</Link>
              {buyerCanCancel(status) && <button onClick={() => setConfirm("cancel")} disabled={busy} className="h-11 px-6 rounded-full border border-red-300 text-red-500 font-semibold text-sm disabled:opacity-50">Cancel order</button>}
            </div>
          </div>

          {dispute && (
            <div className={`${card} p-5`}>
              <h2 className="font-bold mb-1">Dispute</h2>
              <p className="text-xs font-bold uppercase tracking-wider text-orange-500 mb-3">{DISPUTE_LABEL[dispute.status]}</p>
              <p className="text-sm"><span className="font-semibold">Your reason:</span> {dispute.reason}</p>
              {dispute.details && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 whitespace-pre-wrap break-words">{dispute.details}</p>}
              {dispute.photos?.length > 0 && <div className="flex gap-2 mt-3">{dispute.photos.map((u: string) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="w-16 h-16 rounded-2xl overflow-hidden bg-gray-100"><ProductImage url={u} /></a>)}</div>}
              {dispute.seller_response && <div className="mt-4 rounded-2xl bg-gray-50 dark:bg-black/30 p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Seller response</p><p className="whitespace-pre-wrap break-words">{dispute.seller_response}</p></div>}
              {dispute.decision_note && <div className="mt-3 rounded-2xl bg-gray-50 dark:bg-black/30 p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Decision</p><p className="whitespace-pre-wrap break-words">{dispute.decision_note}</p></div>}
            </div>
          )}

          <div className={`${card} overflow-hidden`}>
            <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 font-bold text-sm">Items</div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {(order.order_items || []).map((i: any) => (
                <div key={i.id} className="p-4 flex gap-3">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0"><ProductImage url={i.image_url} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm line-clamp-2">{i.title || "Product"}</p>
                    {i.variant_name && <p className="text-xs text-gray-500">{i.variant_name}</p>}
                    <p className="text-xs text-gray-500 mt-0.5">Qty {i.quantity}</p>
                    {buyerCanReview(status) && i.product_id && <span className="flex flex-wrap gap-x-4"><Link href={`/product/${i.product_id}#reviews`} className="inline-block mt-2 text-xs font-bold text-blue-500">Write a review</Link><Link href={`/review-post?product=${i.product_id}`} className="inline-block mt-2 text-xs font-bold text-blue-500">Share a review post</Link></span>}
                  </div>
                  <p className="font-bold text-sm shrink-0">{formatPrice(i.unit_price * i.quantity)}</p>
                </div>
              ))}
            </div>
            <div className="p-5 bg-gray-50 dark:bg-black/20 text-sm space-y-1">
              <div className="flex justify-between text-gray-500"><span>Items</span><span>{formatPrice(subtotal)}</span></div>
              <div className="flex justify-between text-gray-500"><span>Delivery{order.delivery_zone ? ` (${order.delivery_zone})` : ""}</span><span>{formatPrice(order.shipping_fee || 0)}</span></div>
              {order.discount_amount > 0 && <div className="flex justify-between text-green-600 dark:text-green-400"><span>Discount</span><span>-{formatPrice(order.discount_amount)}</span></div>}
              <div className="flex justify-between font-bold pt-1 text-base"><span>Total</span><span>{formatPrice(order.total)}</span></div>
            </div>
          </div>

          <div className={`${card} p-5 text-sm space-y-3`}>
            <div><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Delivery address</p><p className="break-words">{order.shipping_address}</p><p className="text-gray-500">{order.phone}</p></div>
            {order.payment_method && <div><p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Payment</p><p>{order.payment_method}</p></div>}
          </div>

          <div className={`${card} p-5`}>
            <h2 className="font-bold mb-3">History</h2>
            <ul className="space-y-3">
              {[...events].reverse().map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="w-2 h-2 rounded-full bg-gray-400 mt-1.5 shrink-0" />
                  <div className="min-w-0"><p className="font-semibold">{STATUS_LABEL[e.status] || e.status}</p>{e.note && <p className="text-gray-500 break-words">{e.note}</p>}<p className="text-xs text-gray-400">{fmt(e.created_at)}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>

      {confirm === "cancel" && <ChoiceSheet title="Cancel this order?" message={status === "paid" ? "Your payment will be refunded." : "This order has not been paid yet."} choices={[{ label: "Yes, cancel order", danger: true, onClick: () => run("cancelled", "Cancelled by the buyer") }]} onClose={() => setConfirm(null)} />}
      {confirm === "delivered" && <ChoiceSheet title="Did your order arrive?" message="Confirm only when you have received it." choices={[{ label: "Yes, I received it", onClick: () => run("delivered") }]} onClose={() => setConfirm(null)} />}
      {confirm === "complete" && <ChoiceSheet title="Complete this order?" message="The seller will be paid. You can still report a problem for a few days." choices={[{ label: "Complete order", onClick: () => run("completed") }]} onClose={() => setConfirm(null)} />}
      {disputing && <DisputeSheet orderId={id} meId={me.id} onClose={() => setDisputing(false)} onDone={() => { setDisputing(false); setToast("Dispute opened. The seller has been told."); load(); }} />}
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

function DisputeSheet({ orderId, meId, onClose, onDone }: { orderId: string; meId: string; onClose: () => void; onDone: () => void }) {
  const supabase = createClient();
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [details, setDetails] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true); setError("");
    try {
      const photos: string[] = [];
      for (const f of files) photos.push(await uploadMedia(supabase, meId, f, "dispute"));
      const { error: err } = await supabase.rpc("open_dispute", { p_order_id: orderId, p_reason: reason, p_details: details, p_photos: photos });
      if (err) throw err;
      onDone();
    } catch (e: any) {
      setError(e.message || "Could not open the dispute.");
      setBusy(false);
    }
  };

  return (
    <BottomSheet onClose={onClose} z={270} className="bg-white dark:bg-[#16146A] text-gray-900 dark:text-white" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[440px]">
      <div className="px-5 pt-1 md:pt-5 pb-5 space-y-4">
        <div><h3 className="text-lg font-bold">Report a problem</h3><p className="text-sm text-gray-500">The seller will respond, and an administrator decides if you cannot agree.</p></div>
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">What went wrong</label>
          <DropdownSelect value={reason} onChange={setReason} options={DISPUTE_REASONS.map((r) => ({ value: r, label: r }))} /></div>
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">Details</label>
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={4} placeholder="Tell us what happened" className="w-full bg-white dark:bg-[#0A084B] border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 text-[16px] outline-none focus:ring-2 focus:ring-blue-500 resize-none" /></div>
        <div><label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">Photos (up to 3)</label>
          <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))} className="text-sm" />
          {files.length > 0 && <p className="text-xs text-gray-500 mt-1">{files.length} photo{files.length === 1 ? "" : "s"} selected</p>}</div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2">
          <button onClick={submit} disabled={busy} className="flex-1 h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold disabled:opacity-50">{busy ? "Sending" : "Open dispute"}</button>
        </div>
      </div>
    </BottomSheet>
  );
}

"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { confirmAsk } from "@/lib/confirm";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BottomSheet from "@/components/ui/BottomSheet";
import Toast from "@/components/ui/Toast";
import OrderNote from "@/features/dashboard/OrderNote";
import { formatPrice } from "@/lib/format";
import { toCsv } from "@/lib/importRules";
import { DISPUTE_LABEL, STATUS_BADGE, STATUS_LABEL, orderNumber, sellerCanCancel, sellerCanPack, sellerCanShip, transitionOrder } from "@/lib/orders";

const TABS = [
  { key: "action", label: "Needs action", match: (s: string) => s === "paid" || s === "packed" || s === "refund_requested" },
  { key: "shipped", label: "On the way", match: (s: string) => s === "shipped" || s === "delivered" },
  { key: "done", label: "Completed", match: (s: string) => s === "completed" },
  { key: "closed", label: "Cancelled and refunds", match: (s: string) => ["cancelled", "refunded", "pending_payment"].includes(s) },
  { key: "all", label: "All", match: () => true },
];

const input = "w-full bg-white dark:bg-[#0A084B] border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 text-[16px] outline-none focus:ring-2 focus:ring-blue-500";

export default function DashboardOrders() {
  const router = useRouter();
  const supabase = createClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("action");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [sheet, setSheet] = useState<null | { kind: "ship" | "cancel" | "respond"; order: any }>(null);

  const fetchOrders = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
    if (!store) return router.push("/store/create");

    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items ( id, title, image_url, quantity, unit_price, variant_name ), disputes ( * )")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });
    if (error) { console.error(error); setToast(error.message || "Could not load your orders."); }

    // orders.buyer_id points at auth.users, not profiles, so the buyers are loaded in a second query
    const buyerIds = Array.from(new Set((data || []).map((o: any) => o.buyer_id).filter(Boolean)));
    const buyers = new Map<string, any>();
    if (buyerIds.length > 0) {
      const { data: people } = await supabase.from("profiles").select("id, display_name, username, phone").in("id", buyerIds);
      (people || []).forEach((p: any) => buyers.set(p.id, p));
    }
    setOrders((data || []).map((o: any) => ({ ...o, profiles: buyers.get(o.buyer_id) || null })));
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const act = async (orderId: string, next: any, opts: any = {}) => {
    try {
      await transitionOrder(supabase, orderId, next, opts);
      setToast(next === "packed" ? "Marked as packed." : next === "shipped" ? "Marked as shipped." : "Order cancelled.");
      await fetchOrders();
      return true;
    } catch (e: any) {
      setToast(e.message || "Could not update the order.");
      return false;
    }
  };

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, orders.filter((o) => t.match(o.status)).length])), [orders]);
  const earned = useMemo(() => orders.filter((o) => ["paid", "packed", "shipped", "delivered", "completed", "refund_requested"].includes(o.status)).reduce((n, o) => n + (o.total - (o.commission_amount || 0)), 0), [orders]);

  const visible = useMemo(() => {
    const t = TABS.find((x) => x.key === tab) || TABS[0];
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (!t.match(o.status)) return false;
      if (!q) return true;
      return (o.reference || "").toLowerCase().includes(q) || o.profiles?.display_name?.toLowerCase().includes(q) || o.profiles?.username?.toLowerCase().includes(q);
    });
  }, [orders, tab, search]);

  const exportOrders = () => {
    const rows = orders.map((o: any) => [
      orderNumber(o), new Date(o.created_at).toLocaleDateString(), STATUS_LABEL[o.status] || o.status,
      o.profiles?.display_name || "", o.phone || o.profiles?.phone || "",
      (o.order_items || []).map((i: any) => `${i.title || "Product"} x${i.quantity}`).join("; "),
      o.total / 100, (o.shipping_fee || 0) / 100, (o.commission_amount || 0) / 100, (o.total - (o.commission_amount || 0)) / 100,
    ]);
    const csv = toCsv(["Order", "Date", "Status", "Customer", "Phone", "Items", "Total (NGN)", "Delivery (NGN)", "Commission (NGN)", "You receive (NGN)"], rows);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `parrel-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) return <LoadingGate><DashboardSkeleton /></LoadingGate>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-xl font-bold">Orders</h2><p className="text-sm text-gray-500">Pack, ship and track every order. You are paid after the buyer receives it.</p></div>
        <button onClick={exportOrders} disabled={orders.length === 0} className="h-10 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold shrink-0 disabled:opacity-40">Export CSV</button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Orders", value: orders.length },
          { label: "Need action", value: counts.action },
          { label: "Your share", value: formatPrice(earned) },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-[#0A084B] p-3 md:p-4 rounded-3xl border border-gray-200 dark:border-gray-800">
            <p className="text-[11px] md:text-xs text-gray-500 uppercase tracking-wider">{k.label}</p>
            <p className="text-lg md:text-2xl font-black mt-1 truncate">{k.value}</p>
          </div>
        ))}
      </div>

      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by order number or customer" className="w-full bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-full px-4 h-11 text-[16px] outline-none focus:ring-2 focus:ring-blue-500" />
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${tab === t.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800"}`}>
            {t.label} <span className="opacity-60">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-[#0A084B] p-12 text-center rounded-3xl border border-gray-200 dark:border-gray-800 text-gray-500">{orders.length === 0 ? "No orders yet. Share your store to get your first sale." : "No orders in this list."}</div>
      ) : (
        <div className="space-y-3">
          {visible.map((order) => {
            const isOpen = open === order.id;
            const items = order.order_items || [];
            const dispute = (order.disputes || []).find((d: any) => ["open", "seller_responded"].includes(d.status)) || (order.disputes || [])[0];
            const net = order.total - (order.commission_amount || 0);
            return (
              <div key={order.id} className="bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : order.id)} className="w-full p-4 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-[#16146A] transition-colors">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-gray-500">{orderNumber(order)}</p>
                    <p className="font-semibold truncate">{order.profiles?.display_name || "Customer"}</p>
                    <p className="text-xs text-gray-500">{new Date(order.created_at).toLocaleDateString()} · {items.length} item{items.length === 1 ? "" : "s"}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">{formatPrice(order.total)}</p>
                    <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGE[order.status] || ""}`}>{STATUS_LABEL[order.status] || order.status}</span>
                  </div>
                  <svg className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100 dark:border-gray-800 p-4 grid md:grid-cols-3 gap-5 anim-fade">
                    <div className="md:col-span-2 space-y-3">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Items</h4>
                      {items.map((item: any) => (
                        <div key={item.id} className="flex justify-between text-sm gap-3">
                          <div className="min-w-0"><p className="font-semibold truncate">{item.title || "Product"}</p><p className="text-gray-500">{item.variant_name ? `${item.variant_name} · ` : ""}Qty {item.quantity}</p></div>
                          <p className="font-medium shrink-0">{formatPrice(item.unit_price * item.quantity)}</p>
                        </div>
                      ))}
                      <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-1 text-sm">
                        <div className="flex justify-between text-gray-500"><span>Order total</span><span>{formatPrice(order.total)}</span></div>
                        <div className="flex justify-between text-gray-500"><span>Parrel commission ({(order.commission_bps || 0) / 100}%)</span><span>-{formatPrice(order.commission_amount || 0)}</span></div>
                        <div className="flex justify-between font-bold"><span>You receive</span><span>{formatPrice(net)}</span></div>
                      </div>

                      {(order.tracking_text || order.tracking_url) && <p className="text-sm text-gray-500 break-words">Tracking: {order.tracking_text} {order.tracking_url}</p>}

                      <OrderNote orderId={order.id} />

                      <div className="flex flex-wrap gap-2 pt-2">
                        {order.status !== "pending_payment" && order.status !== "cancelled" && <a href={`/orders/${order.id}/print`} target="_blank" rel="noopener noreferrer" className="h-10 px-5 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold flex items-center">Packing slip</a>}
                        {sellerCanPack(order.status) && <button onClick={() => act(order.id, "packed")} className="h-10 px-5 rounded-full bg-purple-600 text-white text-sm font-bold">Mark packed</button>}
                        {sellerCanShip(order.status) && <button onClick={() => setSheet({ kind: "ship", order })} className="h-10 px-5 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold">Mark shipped</button>}
                        {sellerCanCancel(order.status) && <button onClick={() => setSheet({ kind: "cancel", order })} className="h-10 px-5 rounded-full border border-red-300 text-red-500 text-sm font-semibold">Cancel order</button>}
                      </div>

                      {dispute && (
                        <div className="mt-2 rounded-2xl border border-orange-300 dark:border-orange-900 bg-orange-50 dark:bg-orange-900/10 p-3 text-sm space-y-1">
                          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Dispute: {DISPUTE_LABEL[dispute.status]}</p>
                          <p><span className="font-semibold">Reason:</span> {dispute.reason}</p>
                          {dispute.details && <p className="whitespace-pre-wrap break-words">{dispute.details}</p>}
                          {dispute.photos?.length > 0 && <div className="flex gap-2 pt-1">{dispute.photos.map((u: string) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="text-blue-500 text-xs font-semibold">Photo</a>)}</div>}
                          {dispute.seller_response && <p className="pt-1"><span className="font-semibold">Your response:</span> {dispute.seller_response}</p>}
                          {["open", "seller_responded"].includes(dispute.status) && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              <button onClick={() => setSheet({ kind: "respond", order: { ...order, dispute } })} className="h-9 px-4 rounded-full bg-black dark:bg-white text-white dark:text-black text-xs font-bold">{dispute.seller_response ? "Update response" : "Respond"}</button>
                              <button onClick={async () => {
                                if (!(await confirmAsk({ title: "Refund the buyer?", body: "The buyer is refunded in full and the dispute is closed.", confirmLabel: "Refund", danger: true }))) return;
                                const { error } = await supabase.rpc("decide_dispute", { p_dispute_id: dispute.id, p_refund: true, p_note: "Refunded by the seller" });
                                setToast(error ? error.message : "Buyer refunded.");
                                fetchOrders();
                              }} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-xs font-semibold">Refund buyer</button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="bg-gray-50 dark:bg-black/30 p-4 rounded-xl space-y-2 text-sm">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Delivery</h4>
                      <p className="font-semibold">{order.profiles?.display_name || "Customer"}</p>
                      <p className="text-gray-500">{order.phone || order.profiles?.phone || "No phone"}</p>
                      <p className="bg-white dark:bg-[#0A084B] p-3 rounded-lg border border-gray-100 dark:border-gray-800 break-words">{order.shipping_address || "No address"}</p>
                      {order.delivery_zone && <p className="text-xs text-gray-500">Delivery area: {order.delivery_zone}</p>}
                      <a href={`/settings/help?about=${encodeURIComponent(`Order ${orderNumber(order)}`)}`} className="inline-block pt-1 text-xs font-bold text-blue-500">Problem with this order? Contact Parrel support</a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {sheet && <ActionSheet sheet={sheet} onClose={() => setSheet(null)} onShip={async (t, u) => { const ok = await act(sheet.order.id, "shipped", { trackingText: t, trackingUrl: u }); if (ok) setSheet(null); }} onCancel={async (r) => { const ok = await act(sheet.order.id, "cancelled", { note: r }); if (ok) setSheet(null); }} onRespond={async (text) => {
        const { error } = await supabase.rpc("respond_dispute", { p_dispute_id: sheet.order.dispute.id, p_response: text, p_photos: [] });
        setToast(error ? error.message : "Response sent.");
        if (!error) { setSheet(null); fetchOrders(); }
      }} />}
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

function ActionSheet({ sheet, onClose, onShip, onCancel, onRespond }: { sheet: { kind: "ship" | "cancel" | "respond"; order: any }; onClose: () => void; onShip: (text: string, url: string) => void; onCancel: (reason: string) => void; onRespond: (text: string) => void }) {
  const [a, setA] = useState(sheet.kind === "respond" ? sheet.order.dispute?.seller_response || "" : "");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const wrap = async (fn: () => void | Promise<void>) => { setBusy(true); await fn(); setBusy(false); };
  return (
    <BottomSheet onClose={onClose} z={270} className="bg-white dark:bg-[#16146A] text-gray-900 dark:text-white" desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[420px]">
      <div className="px-5 pt-1 md:pt-5 pb-5 space-y-4">
        {sheet.kind === "ship" && (<>
          <div><h3 className="text-lg font-bold">Mark as shipped</h3><p className="text-sm text-gray-500">Tell the buyer how it was sent, for example the rider name and phone or a courier tracking number.</p></div>
          <input value={a} onChange={(e) => setA(e.target.value)} placeholder="Tracking details or note" className={input} />
          <input value={b} onChange={(e) => setB(e.target.value)} placeholder="Tracking link (optional)" className={input} />
          <button disabled={busy || (a.trim() + b.trim()).length < 3} onClick={() => wrap(() => onShip(a, b))} className="w-full h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold disabled:opacity-40">Mark shipped</button>
        </>)}
        {sheet.kind === "cancel" && (<>
          <div><h3 className="text-lg font-bold">Cancel this order</h3><p className="text-sm text-gray-500">The buyer is refunded and the stock is put back. Give a reason they will see.</p></div>
          <input value={a} onChange={(e) => setA(e.target.value)} placeholder="Reason" className={input} />
          <button disabled={busy || a.trim().length < 3} onClick={() => wrap(() => onCancel(a))} className="w-full h-12 rounded-full bg-red-600 text-white font-bold disabled:opacity-40">Cancel order</button>
        </>)}
        {sheet.kind === "respond" && (<>
          <div><h3 className="text-lg font-bold">Respond to the dispute</h3><p className="text-sm text-gray-500">Explain your side. An administrator reads both sides before deciding.</p></div>
          <textarea value={a} onChange={(e) => setA(e.target.value)} rows={5} placeholder="Your response" className="w-full bg-white dark:bg-[#0A084B] border border-gray-300 dark:border-gray-700 rounded-3xl px-4 py-3 text-[16px] outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          <button disabled={busy || a.trim().length < 3} onClick={() => wrap(() => onRespond(a))} className="w-full h-12 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold disabled:opacity-40">Send response</button>
        </>)}
        <button onClick={onClose} className="w-full h-11 text-gray-500 font-semibold">Close</button>
      </div>
    </BottomSheet>
  );
}

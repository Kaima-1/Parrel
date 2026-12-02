"use client";
import { getAuthUser } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import { orderNumber } from "@/lib/orders";

/** One printable page. The buyer gets a receipt. The seller gets a packing slip with the delivery details and no prices. */
export default function PrintOrder() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [order, setOrder] = useState<any>(null);
  const [buyer, setBuyer] = useState<any>(null);
  const [isSeller, setIsSeller] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push(`/login?next=${encodeURIComponent(`/orders/${id}/print`)}`);
      const { data } = await supabase.from("orders")
        .select("*, stores:store_id ( id, name, handle, owner_id ), order_items ( id, title, variant_name, quantity, unit_price )")
        .eq("id", id).maybeSingle();
      if (!data || data.status === "pending_payment") return setMissing(true);
      const seller = (Array.isArray(data.stores) ? data.stores[0] : data.stores)?.owner_id === user.id;
      setIsSeller(seller);
      if (seller) {
        const { data: p } = await supabase.from("profiles").select("display_name, phone").eq("id", data.buyer_id).maybeSingle();
        setBuyer(p);
      }
      setOrder(data);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (missing) return <p className="p-8 text-center text-gray-500">This order is not available to print.</p>;
  if (!order) return <p className="p-8 text-center text-gray-500">Loading...</p>;

  const store: any = Array.isArray(order.stores) ? order.stores[0] : order.stores;
  const items: any[] = order.order_items || [];
  const subtotal = items.reduce((n, i) => n + i.unit_price * i.quantity, 0);
  const date = new Date(order.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="min-h-screen bg-[#f2f1f7] print:bg-white pb-10 print:pb-0 text-black text-[15px]">
      <div className="sticky top-0 z-10 bg-[#f2f1f7]/90 backdrop-blur print:hidden pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-3 mb-3"><div className="max-w-2xl mx-auto flex gap-3 px-4">
        <button onClick={() => router.back()} className="h-11 px-5 rounded-full border border-gray-300 bg-white text-sm font-semibold shrink-0">Back</button>
        <button onClick={() => window.print()} className="h-11 px-5 rounded-full bg-black text-white text-sm font-bold flex-1 sm:flex-none">Print or save as PDF</button>
      </div></div>
      <div className="max-w-2xl mx-4 sm:mx-auto bg-white p-5 sm:p-8 print:p-0 print:mx-auto rounded-[24px] print:rounded-none shadow-sm print:shadow-none">
        <div className="flex justify-between items-start gap-3 border-b border-gray-300 pb-4">
          <div><p className="text-[26px] leading-none font-black">Parrel</p><p className="text-sm text-gray-600">{isSeller ? "Packing slip" : "Receipt"}</p></div>
          <div className="text-right text-[13px] min-w-0"><p className="font-mono font-bold break-all">{orderNumber(order)}</p><p className="text-gray-600">{date}</p></div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 py-5 text-sm [&>div+div]:border-t [&>div+div]:border-gray-200 [&>div+div]:pt-5 sm:[&>div+div]:border-t-0 sm:[&>div+div]:pt-0">
          <div><p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-1">Sold by</p><p className="font-semibold">{store?.name}</p>{store?.handle && <p className="text-gray-600">@{store.handle}</p>}</div>
          {isSeller && (
            <div><p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-1">Ship to</p>
              <p className="font-semibold">{buyer?.display_name || "Customer"}</p>
              <p className="text-gray-600">{order.phone || buyer?.phone || "No phone"}</p>
              <p className="whitespace-pre-wrap break-words">{order.shipping_address || "No address"}</p>
              {order.delivery_zone && <p className="text-gray-600">Area: {order.delivery_zone}</p>}
            </div>
          )}
          {!isSeller && <div><p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-1">Delivery</p><p className="whitespace-pre-wrap break-words">{order.shipping_address || "No address"}</p>{order.delivery_zone && <p className="text-gray-600">Area: {order.delivery_zone}</p>}</div>}
        </div>

        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase tracking-wider text-gray-500 border-b border-gray-300"><th className="py-2">Item</th><th className="py-2 text-center">Qty</th>{!isSeller && <th className="py-2 text-right">Price</th>}</tr></thead>
          <tbody>{items.map((i) => (
            <tr key={i.id} className="border-b border-gray-100 align-top">
              <td className="py-2 pr-2"><p className="font-semibold">{i.title || "Product"}</p>{i.variant_name && <p className="text-gray-600 text-xs">{i.variant_name}</p>}</td>
              <td className="py-2 text-center">{i.quantity}</td>
              {!isSeller && <td className="py-2 text-right">{formatPrice(i.unit_price * i.quantity)}</td>}
            </tr>
          ))}</tbody>
        </table>

        {!isSeller && (
          <div className="mt-4 ml-auto max-w-xs text-sm space-y-1">
            <div className="flex justify-between"><span className="text-gray-600">Items</span><span>{formatPrice(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Delivery</span><span>{formatPrice(order.shipping_fee || 0)}</span></div>
            {order.discount_amount > 0 && <div className="flex justify-between"><span className="text-gray-600">Discount</span><span>-{formatPrice(order.discount_amount)}</span></div>}
            <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2"><span>Total paid</span><span>{formatPrice(order.total)}</span></div>
          </div>
        )}
        <p className="mt-8 text-xs text-gray-500 text-center leading-relaxed">{isSeller ? "Pack the items above and hand them to the courier. Mark the order as shipped in your dashboard." : "Thank you for shopping on Parrel. Keep this receipt for your records."}</p>
      </div>
    </div>
  );
}

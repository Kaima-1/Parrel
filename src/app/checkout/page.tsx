"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import ProductImage from "@/components/ui/ProductImage";
import { CartLine, enrichCart, groupByStore, readCart, writeCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { addressLabel, cardLabel, detectBrand, formatCardNumber, formatExpiry, isValidCardNumber, onlyDigits, parseExpiry } from "@/lib/payment";

const field = "w-full min-w-0 bg-white dark:bg-[#0f1114] border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 text-[16px] outline-none focus:ring-2 focus:ring-blue-500 transition-shadow appearance-none truncate";
const label = "block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5";

export default function CheckoutPage() {
  const router = useRouter();
  const supabase = createClient();

  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  // Name and phone come from the profile and cannot be edited here
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  // Saved addresses and cards (the default is preselected). "new" means the person types one in.
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [addressChoice, setAddressChoice] = useState("new");
  const [cardChoice, setCardChoice] = useState("new");
  const [newAddress, setNewAddress] = useState("");
  const [saveAddress, setSaveAddress] = useState(true);
  const [cardHolder, setCardHolder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [saveCard, setSaveCard] = useState(true);

  // Everything below is tracked per store, because each store delivers and discounts on its own
  const [zones, setZones] = useState<Record<string, any[]>>({});
  const [zoneId, setZoneId] = useState<Record<string, string>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [discounts, setDiscounts] = useState<Record<string, any>>({});
  const [codeErrors, setCodeErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const stored = JSON.parse(localStorage.getItem("checkout_items") || "null") as CartLine[] | null;
      const lines = stored && stored.length > 0 ? stored : readCart();
      if (lines.length === 0) return router.push("/cart");
      const full = await enrichCart(supabase, lines);
      setItems(full);

      const storeIds = Array.from(new Set(full.map((i) => i.storeId).filter(Boolean))) as string[];
      const { data: zoneRows } = storeIds.length ? await supabase.from("delivery_zones").select("*").in("store_id", storeIds) : { data: [] as any[] };
      const byStore: Record<string, any[]> = {};
      (zoneRows || []).forEach((z: any) => { (byStore[z.store_id] = byStore[z.store_id] || []).push(z); });
      setZones(byStore);
      const pick: Record<string, string> = {};
      Object.entries(byStore).forEach(([sid, list]) => { pick[sid] = list[0].id; });
      setZoneId(pick);

      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login?next=/checkout");
      setUserId(user.id);
      const [{ data: profile }, { data: addrs }, { data: cards }] = await Promise.all([
        supabase.from("profiles").select("display_name, phone").eq("id", user.id).maybeSingle(),
        supabase.from("saved_addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at"),
        supabase.from("saved_cards").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at"),
      ]);
      setName(profile?.display_name || "");
      setPhone(profile?.phone || "");
      setSavedAddresses(addrs || []);
      setSavedCards(cards || []);
      if (addrs && addrs.length > 0) setAddressChoice(addrs[0].id);
      if (cards && cards.length > 0) setCardChoice(cards[0].id);
      setCardHolder(profile?.display_name || "");
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groups = useMemo(() => groupByStore(items), [items]);

  const applyCode = async (storeId: string) => {
    const code = (codes[storeId] || "").trim().toUpperCase();
    if (!code) return setCodeErrors((e) => ({ ...e, [storeId]: "Enter a discount code first." }));
    const group = groups.find((g) => g.storeId === storeId);
    const subtotal = group ? group.items.reduce((n, i) => n + i.price * i.quantity, 0) : 0;
    // The check runs in the database, so buyers never need read access to the store's list of codes
    const { data, error } = await supabase.rpc("validate_discount", { p_store_id: storeId, p_code: code, p_subtotal: subtotal });
    if (error) {
      setDiscounts((d) => ({ ...d, [storeId]: null }));
      return setCodeErrors((e) => ({ ...e, [storeId]: `Could not check the code: ${error.message}` }));
    }
    setDiscounts((d) => ({ ...d, [storeId]: data || null }));
    setCodeErrors((e) => ({ ...e, [storeId]: data ? "" : "That code is not valid for this store." }));
  };

  const totalsFor = (g: { storeId: string; items: CartLine[] }) => {
    const subtotal = g.items.reduce((n, i) => n + i.price * i.quantity, 0);
    const zone = (zones[g.storeId] || []).find((z) => z.id === zoneId[g.storeId]) || null;
    const shipping = zone ? zone.fee : 0;
    const d = discounts[g.storeId];
    const discount = d ? (d.discount_type === "percentage" ? Math.round(subtotal * (d.value / 100)) : Math.min(d.value, subtotal)) : 0;
    return { subtotal, zone, shipping, discount, total: subtotal + shipping - discount };
  };

  const grand = groups.reduce((acc, g) => {
    const t = totalsFor(g);
    return { subtotal: acc.subtotal + t.subtotal, shipping: acc.shipping + t.shipping, discount: acc.discount + t.discount, total: acc.total + t.total };
  }, { subtotal: 0, shipping: 0, discount: 0, total: 0 });

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placing || items.length === 0) return;
    setError("");
    if (!phone || phone.trim().length < 7) return setError("Add your phone number in Delivery and payment settings before ordering.");

    // Work out the delivery address
    let shippingAddress = "";
    const chosenAddress = savedAddresses.find((x) => x.id === addressChoice);
    if (chosenAddress) shippingAddress = addressLabel({ address: chosenAddress.address, city: chosenAddress.city, state: chosenAddress.state });
    else shippingAddress = newAddress.trim();
    if (shippingAddress.length < 6) return setError("Choose a saved address or enter your full delivery address.");

    // Work out the payment method (only masked details are ever kept)
    let paymentLabel = "";
    const chosenCard = savedCards.find((x) => x.id === cardChoice);
    let newCardRow: any = null;
    if (chosenCard) paymentLabel = cardLabel(chosenCard);
    else {
      if (!cardHolder.trim()) return setError("Enter the name on the card.");
      if (!isValidCardNumber(cardNumber)) return setError("That card number does not look right.");
      const exp = parseExpiry(cardExpiry);
      if (!exp) return setError("Enter a valid card expiry (MM/YY).");
      const digits = onlyDigits(cardNumber);
      newCardRow = { holder_name: cardHolder.trim(), brand: detectBrand(digits), last4: digits.slice(-4), exp_month: exp.month, exp_year: exp.year };
      paymentLabel = cardLabel(newCardRow);
    }
    const missingZone = groups.find((g) => (zones[g.storeId] || []).length > 0 && !zoneId[g.storeId]);
    if (missingZone) return setError(`Choose a delivery area for ${missingZone.storeName}.`);

    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/checkout");

    setPlacing(true);

    // Remember new details for next time when asked to
    if (!chosenAddress && saveAddress) await supabase.from("saved_addresses").insert({ user_id: user.id, label: "Home", address: shippingAddress, is_default: savedAddresses.length === 0 });
    if (newCardRow && saveCard) await supabase.from("saved_cards").insert({ user_id: user.id, ...newCardRow, is_default: savedCards.length === 0 });

    const placed: string[] = [];
    const orderIds: string[] = [];
    const failures: string[] = [];

    // One order per store
    for (const g of groups) {
      const t = totalsFor(g);
      const reference = `ORD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const { data: order, error: orderError } = await supabase.from("orders").insert({
        buyer_id: user.id,
        reference,
        total: t.total,
        status: "paid",
        shipping_address: shippingAddress,
        payment_method: paymentLabel,
        phone: phone.trim(),
        shipping_fee: t.shipping,
        delivery_zone: t.zone ? t.zone.name : null,
        discount_amount: t.discount,
      }).select().single();
      if (orderError || !order) { failures.push(`${g.storeName}: ${orderError?.message || "could not create the order"}`); continue; }

      const { error: itemsError } = await supabase.from("order_items").insert(
        g.items.map((i) => ({ order_id: order.id, product_id: i.id, quantity: i.quantity, unit_price: i.price }))
      );
      if (itemsError) { failures.push(`${g.storeName}: ${itemsError.message}`); continue; }
      orderIds.push(order.id);
      g.items.forEach((i) => placed.push(i.cartItemId));
    }

    // Remove only what was actually ordered
    writeCart(readCart().filter((c) => !placed.includes(c.cartItemId)));
    localStorage.removeItem("checkout_items");

    if (orderIds.length === 0) { setError(failures.join(" | ")); setPlacing(false); return; }
    if (failures.length > 0) window.alert(`Some items could not be ordered and are still in your cart.\n${failures.join("\n")}`);
    router.push(`/checkout/success?orderId=${orderIds[0]}`);
  };

  if (!ready) return <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black"><Navbar /><main className="flex-1 p-4 md:p-8"><div className="max-w-5xl mx-auto space-y-4"><div className="skeleton h-8 w-40 rounded-full" /><div className="skeleton h-72 rounded-3xl" /><div className="skeleton h-48 rounded-3xl" /></div></main></div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-32 md:pb-8">
        <form onSubmit={placeOrder} className="w-full max-w-5xl mx-auto">
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
            <Link href="/cart" className="hover:text-gray-900 dark:hover:text-white">Cart</Link><span>/</span><span className="text-gray-900 dark:text-white">Checkout</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black mb-6">Checkout</h1>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
            <div className="space-y-5 min-w-0">
              <section className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-3xl p-5 md:p-6">
                <h2 className="font-bold text-lg mb-4">1. Contact and delivery</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><label className={label}>Full name</label><input value={name} disabled readOnly className={`${field} opacity-70 cursor-not-allowed`} /></div>
                  <div><label className={label}>Phone number</label><input value={phone || "Not added yet"} disabled readOnly className={`${field} opacity-70 cursor-not-allowed`} /></div>
                </div>
                {!phone ? (
                  <p className="text-sm text-red-500 mt-2">Add your phone number in <Link href="/settings/delivery" className="font-semibold underline">Delivery and payment</Link> to place an order.</p>
                ) : (
                  <p className="text-xs text-gray-500 mt-2">Taken from your profile. Change them in <Link href="/settings/delivery" className="text-blue-500 font-semibold">Settings</Link>.</p>
                )}

                <div className="mt-5">
                  <label className={label}>Delivery address</label>
                  <select value={addressChoice} onChange={(e) => setAddressChoice(e.target.value)} className={field}>
                    {savedAddresses.map((a) => <option key={a.id} value={a.id}>{addressLabel(a)}{a.is_default ? " (default)" : ""}</option>)}
                    <option value="new">Enter a new address</option>
                  </select>
                  {addressChoice === "new" && (
                    <div className="mt-3">
                      <textarea value={newAddress} onChange={(e) => setNewAddress(e.target.value)} rows={3} autoComplete="street-address" placeholder="Street, area, city, state" className={`${field} !h-auto !rounded-3xl py-3 resize-none whitespace-normal`} />
                      <label className="flex items-center gap-2 mt-2 text-sm text-gray-600 dark:text-gray-400"><input type="checkbox" className="w-5 h-5 rounded shrink-0" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />Save this address to my profile</label>
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <label className={label}>Payment card</label>
                  <select value={cardChoice} onChange={(e) => setCardChoice(e.target.value)} className={field}>
                    {savedCards.map((c) => <option key={c.id} value={c.id}>{cardLabel(c)}{c.is_default ? " (default)" : ""}</option>)}
                    <option value="new">Use a new card</option>
                  </select>
                  {cardChoice === "new" && (
                    <div className="mt-3 space-y-3">
                      <input value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} autoComplete="cc-name" placeholder="Name on card" className={field} />
                      <div className="grid grid-cols-[1fr_110px] gap-3">
                        <input value={cardNumber} onChange={(e) => setCardNumber(formatCardNumber(e.target.value))} inputMode="numeric" autoComplete="cc-number" placeholder="Card number" className={field} />
                        <input value={cardExpiry} onChange={(e) => setCardExpiry(formatExpiry(e.target.value))} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" className={field} />
                      </div>
                      <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400"><input type="checkbox" className="w-5 h-5 rounded shrink-0" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)} />Save this card (only the last 4 digits and expiry are kept)</label>
                    </div>
                  )}
                </div>
              </section>

              <section className="space-y-4">
                <h2 className="font-bold text-lg px-1">2. Review items and delivery</h2>
                {groups.map((g) => {
                  const t = totalsFor(g);
                  const list = zones[g.storeId] || [];
                  return (
                    <div key={g.storeId} className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-3xl overflow-hidden">
                      <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 font-bold text-sm">{g.storeName}</div>
                      <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {g.items.map((i) => (
                          <div key={i.cartItemId} className="p-4 flex gap-3">
                            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0"><ProductImage url={i.image} /></div>
                            <div className="flex-1 min-w-0"><p className="font-semibold text-sm line-clamp-2">{i.title}</p>{i.variantName && <p className="text-xs text-gray-500">{i.variantName}</p>}<p className="text-xs text-gray-500 mt-0.5">Qty {i.quantity}</p></div>
                            <p className="font-bold text-sm shrink-0">{formatPrice(i.price * i.quantity)}</p>
                          </div>
                        ))}
                      </div>
                      <div className="p-5 bg-gray-50 dark:bg-black/20 space-y-4">
                        <div>
                          <label className={label}>Delivery area</label>
                          {list.length === 0 ? <p className="text-sm text-gray-500">This store has not set delivery areas, so delivery is free or arranged with the seller.</p> : (
                            <div className="grid sm:grid-cols-2 gap-2">
                              {list.map((z) => (
                                <label key={z.id} className={`flex items-center justify-between gap-3 px-4 min-h-[52px] rounded-full border-2 cursor-pointer transition-colors ${zoneId[g.storeId] === z.id ? "border-black dark:border-white bg-white dark:bg-[#16181C]" : "border-gray-200 dark:border-gray-700 hover:border-gray-400"}`}>
                                  <span className="flex items-center gap-2 min-w-0"><input type="radio" className="w-5 h-5" name={`zone-${g.storeId}`} checked={zoneId[g.storeId] === z.id} onChange={() => setZoneId((s) => ({ ...s, [g.storeId]: z.id }))} /><span className="text-sm font-semibold truncate">{z.name}</span></span>
                                  <span className="text-sm font-bold shrink-0">{formatPrice(z.fee)}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                        <div>
                          <label className={label}>Discount code</label>
                          <div className="flex gap-2">
                            <input value={codes[g.storeId] || ""} onChange={(e) => setCodes((c) => ({ ...c, [g.storeId]: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(g.storeId); } }} placeholder="Enter code" className={`${field} uppercase`} />
                            <button type="button" onClick={() => applyCode(g.storeId)} className="h-12 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-semibold text-sm active:opacity-80 shrink-0">Apply</button>
                          </div>
                          {codeErrors[g.storeId] && <p className="text-xs text-red-500 mt-1.5">{codeErrors[g.storeId]}</p>}
                          {discounts[g.storeId] && <p className="text-xs text-green-600 dark:text-green-400 mt-1.5">Code applied. You save {formatPrice(t.discount)}.</p>}
                        </div>
                        <div className="text-sm space-y-1 pt-1">
                          <div className="flex justify-between text-gray-500"><span>Items</span><span>{formatPrice(t.subtotal)}</span></div>
                          <div className="flex justify-between text-gray-500"><span>Delivery</span><span>{formatPrice(t.shipping)}</span></div>
                          {t.discount > 0 && <div className="flex justify-between text-green-600 dark:text-green-400"><span>Discount</span><span>-{formatPrice(t.discount)}</span></div>}
                          <div className="flex justify-between font-bold pt-1"><span>Store total</span><span>{formatPrice(t.total)}</span></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>

            <aside className="lg:sticky lg:top-6 space-y-4">
              <div className="bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-3xl p-5">
                <h2 className="font-bold text-lg mb-4">Order summary</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-gray-500">Items</span><span className="font-semibold">{formatPrice(grand.subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Delivery</span><span className="font-semibold">{formatPrice(grand.shipping)}</span></div>
                  {grand.discount > 0 && <div className="flex justify-between text-green-600 dark:text-green-400"><span>Discounts</span><span className="font-semibold">-{formatPrice(grand.discount)}</span></div>}
                </div>
                <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800"><span className="font-bold">Total</span><span className="text-2xl font-black">{formatPrice(grand.total)}</span></div>
                {error && <p className="text-sm text-red-500 mt-4">{error}</p>}
                <button type="submit" disabled={placing} className="hidden lg:block w-full mt-5 h-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50 transition-colors">{placing ? "Placing order..." : `Place order · ${formatPrice(grand.total)}`}</button>
                {groups.length > 1 && <p className="text-xs text-gray-500 mt-3">You are ordering from {groups.length} stores. Each store ships separately.</p>}
              </div>
            </aside>
          </div>

          {/* Phones: sticky place order bar */}
          <div className="lg:hidden fixed bottom-[56px] inset-x-0 z-40 bg-white/95 dark:bg-[#16181C]/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0"><p className="text-xs text-gray-500">Total</p><p className="text-lg font-black truncate">{formatPrice(grand.total)}</p></div>
            <button type="submit" disabled={placing} className="h-12 px-8 rounded-full bg-blue-600 text-white font-bold disabled:opacity-50 shrink-0">{placing ? "Placing..." : "Place order"}</button>
          </div>
        </form>
      </main>
    </div>
  );
}

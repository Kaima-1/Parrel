"use client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { addressLabel, cardLabel, detectBrand, formatCardNumber, formatExpiry, isValidCardNumber, onlyDigits, parseExpiry } from "@/lib/payment";
import { normalizeNgPhone } from "@/lib/validators";

const field = "w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500";
const label = "block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1";
const card = "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-2xl p-5 md:p-6";

export default function DeliverySettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [phone, setPhone] = useState("");
  const [addresses, setAddresses] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  // New address form
  const [adding, setAdding] = useState(false);
  const [aLabel, setALabel] = useState("Home");
  const [aText, setAText] = useState("");
  const [aCity, setACity] = useState("");
  const [aState, setAState] = useState("");

  // New card form
  const [addingCard, setAddingCard] = useState(false);
  const [holder, setHolder] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login?next=/settings/delivery");
    setUserId(user.id);
    const [{ data: p }, { data: a }, { data: c }] = await Promise.all([
      supabase.from("profiles").select("display_name, phone").eq("id", user.id).maybeSingle(),
      supabase.from("saved_addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at"),
      supabase.from("saved_cards").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at"),
    ]);
    setProfile(p);
    setPhone(p?.phone || "");
    setAddresses(a || []);
    setCards(c || []);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 2600);
    return () => clearTimeout(t);
  }, [message]);

  const savePhone = async () => {
    if (!userId) return;
    const normalized = normalizeNgPhone(phone);
    if (!normalized) return setMessage("Enter a Nigerian mobile number, like 0803 123 4567.");
    const { error } = await supabase.from("profiles").update({ phone: normalized }).eq("id", userId);
    if (!error) setPhone(normalized);
    setMessage(error ? "Could not save your phone number. Run the latest SQL (069) first." : "Phone number saved");
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const { error } = await supabase.from("saved_addresses").insert({
      user_id: userId, label: aLabel.trim() || "Home", address: aText.trim(), city: aCity.trim() || null, state: aState.trim() || null, is_default: addresses.length === 0,
    });
    if (error) return setMessage("Could not save the address. Run the latest SQL (069) first.");
    setAText(""); setACity(""); setAState(""); setAdding(false);
    setMessage("Address saved");
    load();
  };

  const makeDefault = async (table: "saved_addresses" | "saved_cards", id: string) => {
    if (!userId) return;
    await supabase.from(table).update({ is_default: false }).eq("user_id", userId);
    await supabase.from(table).update({ is_default: true }).eq("id", id);
    setMessage("Default updated");
    load();
  };

  const remove = async (table: "saved_addresses" | "saved_cards", row: any) => {
    if (!(await confirmAsk({ title: "Remove this?", body: "You can add it again later.", confirmLabel: "Remove", danger: true }))) return;
    await supabase.from(table).delete().eq("id", row.id);
    // Keep one default when the default is removed
    const rest = (table === "saved_addresses" ? addresses : cards).filter((x) => x.id !== row.id);
    if (row.is_default && rest.length > 0) await supabase.from(table).update({ is_default: true }).eq("id", rest[0].id);
    load();
  };

  const addCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (!isValidCardNumber(number)) return setMessage("That card number does not look right.");
    const exp = parseExpiry(expiry);
    if (!exp) return setMessage("Enter a valid expiry date (MM/YY) that has not passed.");
    // Only the brand, last 4 digits and expiry are stored. The full number is dropped here.
    const digits = onlyDigits(number);
    const { error } = await supabase.from("saved_cards").insert({
      user_id: userId, holder_name: holder.trim(), brand: detectBrand(digits), last4: digits.slice(-4), exp_month: exp.month, exp_year: exp.year, is_default: cards.length === 0,
    });
    if (error) return setMessage("Could not save the card. Run the latest SQL (069) first.");
    setHolder(""); setNumber(""); setExpiry(""); setAddingCard(false);
    setMessage("Card saved");
    load();
  };

  if (loading) return <div className="min-h-screen bg-gray-50 dark:bg-black" />;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 pb-28 md:pb-8">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex items-center gap-3">
            <Link href="/settings" aria-label="Back" className="p-2 -ml-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></Link>
            <div><h1 className="text-xl font-bold">Delivery and payment</h1><p className="text-sm text-gray-500">Saved details fill in your checkout automatically.</p></div>
          </div>

          <section className={card}>
            <h2 className="font-bold mb-4">Contact</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className={label}>Name</label><input value={profile?.display_name || ""} disabled className={`${field} opacity-70`} /><p className="text-xs text-gray-500 mt-1">Change it in <Link href="/profile/edit" className="text-blue-500 font-semibold">Edit profile</Link>.</p></div>
              <div><label className={label}>Phone number</label><div className="flex gap-2"><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" placeholder="080..." className={field} /><button onClick={savePhone} className="px-4 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-semibold">Save</button></div></div>
            </div>
          </section>

          <section className={card}>
            <div className="flex items-center justify-between mb-4"><h2 className="font-bold">Addresses</h2>{!adding && <button onClick={() => setAdding(true)} className="text-sm font-semibold text-blue-600 dark:text-blue-400">Add address</button>}</div>
            {addresses.length === 0 && !adding && <p className="text-sm text-gray-500">No saved addresses yet.</p>}
            <div className="space-y-2">
              {addresses.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-800">
                  <div className="min-w-0"><p className="text-sm font-semibold">{a.label}{a.is_default && <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">DEFAULT</span>}</p><p className="text-sm text-gray-600 dark:text-gray-400 break-words">{addressLabel({ address: a.address, city: a.city, state: a.state })}</p></div>
                  <div className="flex flex-col items-end gap-1 shrink-0 text-sm font-semibold">{!a.is_default && <button onClick={() => makeDefault("saved_addresses", a.id)} className="text-blue-600 dark:text-blue-400">Make default</button>}<button onClick={() => remove("saved_addresses", a)} className="text-red-500">Remove</button></div>
                </div>
              ))}
            </div>
            {adding && (
              <form onSubmit={addAddress} className="mt-4 space-y-3 p-4 rounded-xl bg-gray-50 dark:bg-black/30">
                <div className="grid sm:grid-cols-[140px_1fr] gap-3"><div><label className={label}>Label</label><select value={aLabel} onChange={(e) => setALabel(e.target.value)} className={field}><option>Home</option><option>Work</option><option>Other</option></select></div><div><label className={label}>Address</label><input value={aText} onChange={(e) => setAText(e.target.value)} required placeholder="House number, street, area" className={field} /></div></div>
                <div className="grid sm:grid-cols-2 gap-3"><div><label className={label}>City</label><input value={aCity} onChange={(e) => setACity(e.target.value)} className={field} /></div><div><label className={label}>State</label><input value={aState} onChange={(e) => setAState(e.target.value)} className={field} /></div></div>
                <div className="flex gap-3"><button type="submit" className="px-5 py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-semibold">Save address</button><button type="button" onClick={() => setAdding(false)} className="text-sm font-semibold text-gray-500">Cancel</button></div>
              </form>
            )}
          </section>

          <section className={card}>
            <div className="flex items-center justify-between mb-1"><h2 className="font-bold">Cards</h2>{!addingCard && <button onClick={() => setAddingCard(true)} className="text-sm font-semibold text-blue-600 dark:text-blue-400">Add card</button>}</div>
            <p className="text-xs text-gray-500 mb-4">For your safety we only keep the card brand, the last 4 digits and the expiry date. The full number and security code are never stored.</p>
            {cards.length === 0 && !addingCard && <p className="text-sm text-gray-500">No saved cards yet.</p>}
            <div className="space-y-2">
              {cards.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-800">
                  <div className="min-w-0"><p className="text-sm font-semibold">{cardLabel(c)}{c.is_default && <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">DEFAULT</span>}</p><p className="text-xs text-gray-500 truncate">{c.holder_name}</p></div>
                  <div className="flex flex-col items-end gap-1 shrink-0 text-sm font-semibold">{!c.is_default && <button onClick={() => makeDefault("saved_cards", c.id)} className="text-blue-600 dark:text-blue-400">Make default</button>}<button onClick={() => remove("saved_cards", c)} className="text-red-500">Remove</button></div>
                </div>
              ))}
            </div>
            {addingCard && (
              <form onSubmit={addCard} className="mt-4 space-y-3 p-4 rounded-xl bg-gray-50 dark:bg-black/30">
                <div><label className={label}>Name on card</label><input value={holder} onChange={(e) => setHolder(e.target.value)} required autoComplete="cc-name" className={field} /></div>
                <div className="grid sm:grid-cols-[1fr_120px] gap-3"><div><label className={label}>Card number</label><input value={number} onChange={(e) => setNumber(formatCardNumber(e.target.value))} required inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" className={field} /></div><div><label className={label}>Expiry</label><input value={expiry} onChange={(e) => setExpiry(formatExpiry(e.target.value))} required inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" className={field} /></div></div>
                <div className="flex gap-3"><button type="submit" className="px-5 py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-semibold">Save card</button><button type="button" onClick={() => { setAddingCard(false); setNumber(""); }} className="text-sm font-semibold text-gray-500">Cancel</button></div>
              </form>
            )}
          </section>
        </div>
      </main>
      {message && <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-1/2 -translate-x-1/2 toast-pill text-[var(--app-text)] px-5 min-h-[44px] flex items-center rounded-full z-[120] text-sm font-semibold anim-pop">{message}</div>}
    </div>
  );
}

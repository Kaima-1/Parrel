"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DropdownSelect from "@/components/ui/DropdownSelect";
import Toast from "@/components/ui/Toast";
import { formatPrice } from "@/lib/format";

const input = "w-full bg-white dark:bg-[#0A084B] border border-gray-300 dark:border-gray-700 rounded-full px-4 h-12 text-[16px] outline-none focus:ring-2 focus:ring-blue-500";
const label = "block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5";
const card = "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5";

const ENTRY_LABEL: Record<string, string> = {
  seller_earning: "Earning from an order",
  payout: "Payout",
  payout_reversal: "Payout returned",
  refund_reversal: "Earning taken back (refund)",
  adjustment: "Adjustment",
};

export default function PayoutsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<any>(null);
  const [balance, setBalance] = useState({ available: 0, pending: 0, paid_out: 0 });
  const [account, setAccount] = useState<any>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [banks, setBanks] = useState<{ name: string; code: string }[]>([]);
  const [paystackOn, setPaystackOn] = useState(false);
  const [bankCode, setBankCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: s } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
    if (!s) return router.push("/store/create");
    setStore(s);
    const [{ data: bal }, { data: acc }, { data: po }, { data: led }] = await Promise.all([
      supabase.rpc("seller_balance", { p_store: s.id }),
      supabase.from("payout_accounts").select("*").eq("store_id", s.id).maybeSingle(),
      supabase.from("payouts").select("*").eq("store_id", s.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("ledger_entries").select("*").eq("store_id", s.id).eq("account", "seller").order("created_at", { ascending: false }).limit(40),
    ]);
    if (bal) setBalance(bal);
    setAccount(acc);
    if (acc) { setBankCode(acc.bank_code || ""); setBankName(acc.bank_name || ""); setNumber(acc.account_number || ""); setHolder(acc.account_name || ""); }
    setPayouts(po || []);
    setLedger(led || []);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => {
    load();
    fetch("/api/paystack/banks").then((r) => r.json()).then((j) => { setPaystackOn(!!j.configured); setBanks(j.banks || []); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveAccount = async () => {
    setSaving(true);
    try {
      if (paystackOn && banks.length > 0) {
        const res = await fetch("/api/paystack/recipient", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountNumber: number, bankCode, bankName }) });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not verify the account.");
        setToast(`Verified: ${json.account_name}`);
      } else {
        if (number.replace(/\D/g, "").length < 10 || !bankName.trim() || !holder.trim()) throw new Error("Enter the bank, a 10 digit account number and the account name.");
        const { error } = await supabase.from("payout_accounts").upsert({ store_id: store.id, bank_code: bankCode || null, bank_name: bankName.trim(), account_number: number.replace(/\D/g, ""), account_name: holder.trim() });
        if (error) throw error;
        setToast("Bank details saved.");
      }
      await load();
    } catch (e: any) {
      setToast(e.message || "Could not save the bank details.");
    }
    setSaving(false);
  };

  const withdraw = async () => {
    setWithdrawing(true);
    try {
      const res = await fetch("/api/payouts/request", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not start the payout.");
      setToast("Payout requested.");
      await load();
    } catch (e: any) { setToast(e.message); }
    setWithdrawing(false);
  };

  const submitId = async () => {
    if (!file) return;
    setSaving(true);
    try {
      const { data: { user } } = await getAuthUser(supabase);
      const path = `${user!.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: up } = await supabase.storage.from("verification").upload(path, file, { upsert: false });
      if (up) throw up;
      const { error } = await supabase.from("stores").update({ verification_status: "pending", verification_doc: path }).eq("id", store.id);
      if (error) throw error;
      setToast("ID sent for review.");
      setFile(null);
      await load();
    } catch (e: any) { setToast(e.message || "Could not upload the ID."); }
    setSaving(false);
  };

  if (loading) return <LoadingGate><div className="p-6 max-w-3xl mx-auto"><ListRowsSkeleton rows={5} /></div></LoadingGate>;

  const vs = store?.verification_status || "none";
  const hasAccount = !!account?.account_number;
  const verified = !!account?.verified_at;

  return (
    <div className="space-y-5 max-w-3xl">
      <div><h2 className="text-xl font-bold">Payouts</h2><p className="text-sm text-gray-500">Money from completed orders, paid to your bank account every week.</p></div>

      <div className="grid grid-cols-3 gap-3">
        {[{ label: "Available", value: balance.available }, { label: "Pending", value: balance.pending }, { label: "Paid out", value: balance.paid_out }].map((k) => (
          <div key={k.label} className="bg-white dark:bg-[#0A084B] p-3 md:p-4 rounded-3xl border border-gray-200 dark:border-gray-800">
            <p className="text-[11px] md:text-xs text-gray-500 uppercase tracking-wider">{k.label}</p>
            <p className="text-base md:text-2xl font-black mt-1 truncate">{formatPrice(k.value)}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-500 -mt-2">Pending money is from paid orders that are not complete yet. It becomes available when the buyer confirms delivery or after 7 days.</p>
      <button onClick={withdraw} disabled={withdrawing || balance.available <= 0 || !hasAccount} className="h-12 px-7 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold disabled:opacity-40">{withdrawing ? "Requesting" : "Withdraw available balance"}</button>
      {!hasAccount && <p className="text-sm text-orange-500">Add your bank details below before you can withdraw.</p>}

      <section className={card}>
        <h3 className="font-bold mb-4">Bank account</h3>
        <div className="space-y-4">
          <div>
            <label className={label}>Bank</label>
            {paystackOn && banks.length > 0 ? (
              <DropdownSelect value={bankCode} placeholder="Choose your bank" onChange={(v) => { setBankCode(v); setBankName(banks.find((b) => b.code === v)?.name || ""); }} options={banks.map((b) => ({ value: b.code, label: b.name }))} />
            ) : (
              <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank name" className={input} />
            )}
          </div>
          <div><label className={label}>Account number</label><input value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" placeholder="10 digit account number" className={input} /></div>
          {!(paystackOn && banks.length > 0) && <div><label className={label}>Account name</label><input value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="Name on the account" className={input} /></div>}
          {paystackOn && holder && verified && <p className="text-sm text-green-600">Verified account name: <span className="font-semibold">{holder}</span></p>}
          {!paystackOn && <p className="text-xs text-gray-500">Account checking is not switched on yet, so these details are saved but not verified.</p>}
          <button onClick={saveAccount} disabled={saving || number.length < 10} className="h-11 px-6 rounded-full bg-blue-600 text-white font-bold text-sm disabled:opacity-40">{saving ? "Saving" : paystackOn && banks.length > 0 ? "Verify and save" : "Save bank details"}</button>
        </div>
      </section>

      <section className={card}>
        <div className="flex items-center justify-between gap-3 mb-2"><h3 className="font-bold">Store verification</h3>
          <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${vs === "approved" ? "bg-green-100 text-green-700" : vs === "pending" ? "bg-yellow-100 text-yellow-700" : vs === "rejected" ? "bg-red-100 text-red-700" : "bg-gray-100 dark:bg-gray-800 text-gray-500"}`}>{vs === "none" ? "Not verified" : vs}</span></div>
        <p className="text-sm text-gray-500 mb-3">Upload a government ID or a CAC certificate. It is stored privately and only the Parrel team can see it. Verified stores get a badge buyers trust.</p>
        {vs === "rejected" && store?.verification_note && <p className="text-sm text-red-500 mb-3">Not approved: {store.verification_note}</p>}
        {(vs === "none" || vs === "rejected") && (
          <div className="flex flex-wrap items-center gap-3">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm max-w-full" />
            <button onClick={submitId} disabled={!file || saving} className="h-11 px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm disabled:opacity-40">Send for review</button>
          </div>
        )}
        {vs === "pending" && <p className="text-sm text-gray-500">We are reviewing your document. This usually takes a day or two.</p>}
      </section>

      <section className={card}>
        <h3 className="font-bold mb-3">Payout history</h3>
        {payouts.length === 0 ? <p className="text-sm text-gray-500">No payouts yet.</p> : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {payouts.map((p) => (
              <li key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0"><p className="font-semibold">{formatPrice(p.amount)}</p><p className="text-xs text-gray-500">{new Date(p.created_at).toLocaleDateString()} · {p.reference}</p>{p.failure_reason && <p className="text-xs text-red-500">{p.failure_reason}</p>}</div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${p.status === "success" ? "bg-green-100 text-green-700" : p.status === "failed" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>{p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h3 className="font-bold mb-3">Statement</h3>
        {ledger.length === 0 ? <p className="text-sm text-gray-500">Nothing here yet. Earnings appear when an order is completed.</p> : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {ledger.map((e) => (
              <li key={e.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0"><p className="font-semibold truncate">{ENTRY_LABEL[e.entry_type] || e.entry_type}</p><p className="text-xs text-gray-500 truncate">{new Date(e.created_at).toLocaleString()} · {e.note}</p></div>
                <span className={`font-bold shrink-0 ${e.amount < 0 ? "text-red-500" : "text-green-600"}`}>{e.amount < 0 ? "-" : "+"}{formatPrice(Math.abs(e.amount))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

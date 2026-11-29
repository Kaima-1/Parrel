"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkOrderNote, friendlyQaError, MAX_ORDER_NOTE } from "@/lib/qa";

/** A private note on an order, for the seller only (for example "Call before delivery"). The buyer can never read it. */
export default function OrderNote({ orderId }: { orderId: string }) {
  const [saved, setSaved] = useState("");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    createClient().from("order_seller_notes").select("note").eq("order_id", orderId).maybeSingle().then(({ data }: any) => {
      if (!live) return;
      setSaved(data?.note || ""); setText(data?.note || ""); setReady(true);
    });
    return () => { live = false; };
  }, [orderId]);

  const save = async () => {
    const c = checkOrderNote(text);
    if (!c.ok) return setError(c.message);
    setBusy(true); setError("");
    const supabase = createClient();
    const { error: err } = c.value
      ? await supabase.from("order_seller_notes").upsert({ order_id: orderId, note: c.value }, { onConflict: "order_id" })
      : await supabase.from("order_seller_notes").delete().eq("order_id", orderId);
    setBusy(false);
    if (err) return setError(friendlyQaError(err.message));
    setSaved(c.value); setText(c.value); setEditing(false);
  };

  if (!ready) return null;
  if (!editing) {
    return (
      <div className="rounded-2xl bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-900/40 p-3 text-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-yellow-700 dark:text-yellow-500">Private note (only you see this)</p>
        {saved && <p className="mt-1 whitespace-pre-wrap break-words">{saved}</p>}
        <button onClick={() => setEditing(true)} className="mt-1 text-xs font-semibold text-blue-500">{saved ? "Edit note" : "Add a note"}</button>
      </div>
    );
  }
  return (
    <div className="rounded-2xl bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-900/40 p-3 space-y-2">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={MAX_ORDER_NOTE} placeholder="For example: call before delivery" aria-label="Private note" className="w-full rounded-xl bg-white dark:bg-[#1C1C4A] px-3 py-2 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button onClick={save} disabled={busy} className="h-9 px-4 rounded-full bg-black dark:bg-white text-white dark:text-black text-xs font-bold disabled:opacity-50">{busy ? "Saving" : "Save note"}</button>
        <button onClick={() => { setEditing(false); setText(saved); setError(""); }} className="h-9 px-3 text-xs font-semibold text-gray-500">Cancel</button>
      </div>
    </div>
  );
}

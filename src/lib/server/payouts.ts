import { serviceClient } from "@/lib/server/service";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

/**
 * Takes each store's available balance (the database records the payout in the ledger first, so it cannot be paid twice)
 * and sends it. In test mode nothing real moves and the payout is marked paid at once.
 */
export async function processPayouts(storeId?: string) {
  const svc = serviceClient();
  const { data: queued, error } = await svc.rpc("queue_payouts", { p_store: storeId ?? null, p_min: null });
  if (error) throw new Error(error.message);
  const { data: modeRow } = await svc.from("platform_settings").select("value").eq("key", "payment_mode").maybeSingle();
  const mode = String(modeRow?.value ?? "test").replace(/"/g, "");
  const results: { reference: string; store_id: string; amount: number; status: string; error?: string }[] = [];

  for (const p of (queued as any[]) || []) {
    const base = { reference: p.reference as string, store_id: p.store_id as string, amount: p.amount as number };
    if (mode !== "paystack") {
      await svc.rpc("mark_payout_result", { p_reference: p.reference, p_success: true, p_transfer_code: "TEST", p_reason: null });
      results.push({ ...base, status: "success" });
      continue;
    }
    if (!paystackConfigured()) {
      // Live mode without keys must never look like a successful transfer
      await svc.rpc("mark_payout_result", { p_reference: p.reference, p_success: false, p_transfer_code: null, p_reason: "Paystack is not configured on the server." });
      results.push({ ...base, status: "failed", error: "Paystack is not configured" });
      continue;
    }
    if (!p.recipient_code) {
      await svc.rpc("mark_payout_result", { p_reference: p.reference, p_success: false, p_transfer_code: null, p_reason: "Your bank account is not verified yet." });
      results.push({ ...base, status: "failed", error: "no recipient" });
      continue;
    }
    try {
      const res: any = await paystackFetch("/transfer", {
        method: "POST",
        body: JSON.stringify({ source: "balance", amount: p.amount, recipient: p.recipient_code, reason: "Parrel payout", reference: p.reference }),
      });
      const code = res?.data?.transfer_code as string | undefined;
      if (res?.data?.status === "success") await svc.rpc("mark_payout_result", { p_reference: p.reference, p_success: true, p_transfer_code: code ?? null, p_reason: null });
      else await svc.rpc("set_payout_processing", { p_reference: p.reference, p_transfer_code: code ?? null });
      results.push({ ...base, status: res?.data?.status === "success" ? "success" : "processing" });
    } catch (err: any) {
      await svc.rpc("mark_payout_result", { p_reference: p.reference, p_success: false, p_transfer_code: null, p_reason: String(err?.message || "Transfer failed") });
      results.push({ ...base, status: "failed", error: String(err?.message || err) });
    }
  }
  return results;
}

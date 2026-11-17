import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";
import { serviceClient } from "@/lib/server/service";

/** Confirms the account name with Paystack, creates the transfer recipient, and saves the verified bank details. */
export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!paystackConfigured()) return NextResponse.json({ error: "Account checking is not set up yet." }, { status: 503 });

  const body = await req.json().catch(() => ({}));
  const number = String(body.accountNumber || "").replace(/\D/g, "");
  const bankCode = String(body.bankCode || "");
  const bankName = String(body.bankName || "");
  if (number.length !== 10 || !bankCode) return NextResponse.json({ error: "Enter a 10 digit account number and choose a bank." }, { status: 400 });

  const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
  if (!store) return NextResponse.json({ error: "You do not have a store." }, { status: 403 });

  try {
    const resolved: any = await paystackFetch(`/bank/resolve?account_number=${number}&bank_code=${encodeURIComponent(bankCode)}`);
    const accountName = resolved.data.account_name as string;
    const rec: any = await paystackFetch("/transferrecipient", {
      method: "POST",
      body: JSON.stringify({ type: "nuban", name: accountName, account_number: number, bank_code: bankCode, currency: "NGN" }),
    });
    const { error } = await serviceClient().from("payout_accounts").upsert({
      store_id: store.id, bank_code: bankCode, bank_name: bankName, account_number: number, account_name: accountName,
      recipient_code: rec.data.recipient_code, verified_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return NextResponse.json({ account_name: accountName });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || "Could not verify that account.") }, { status: 422 });
  }
}

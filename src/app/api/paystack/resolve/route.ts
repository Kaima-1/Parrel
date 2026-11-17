import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

export async function GET(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!paystackConfigured()) return NextResponse.json({ error: "Account checking is not set up yet." }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const number = (searchParams.get("account_number") || "").replace(/\D/g, "");
  const bank = searchParams.get("bank_code") || "";
  if (number.length !== 10 || !bank) return NextResponse.json({ error: "Enter a 10 digit account number and choose a bank." }, { status: 400 });
  try {
    const res: any = await paystackFetch(`/bank/resolve?account_number=${number}&bank_code=${encodeURIComponent(bank)}`);
    return NextResponse.json({ account_name: res.data.account_name });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || "Could not find that account.") }, { status: 422 });
  }
}

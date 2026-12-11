import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

/** Looks up an account name from a 10 digit number and bank code so the buyer can confirm it is theirs. */
export async function GET(req: Request) {
  const { error } = await requireUser();
  if (error) return error;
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

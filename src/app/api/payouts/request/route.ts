import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { processPayouts } from "@/lib/server/payouts";

/** A seller asks to be paid now instead of waiting for the weekly run. */
export async function POST() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
  if (!store) return NextResponse.json({ error: "You do not have a store." }, { status: 403 });
  const { data: account } = await supabase.from("payout_accounts").select("account_number").eq("store_id", store.id).maybeSingle();
  if (!account?.account_number) return NextResponse.json({ error: "Add your bank details first." }, { status: 400 });
  try {
    const payouts = await processPayouts(store.id);
    if (payouts.length === 0) return NextResponse.json({ error: "Your available balance is below the minimum payout." }, { status: 409 });
    return NextResponse.json({ payouts });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 500 });
  }
}

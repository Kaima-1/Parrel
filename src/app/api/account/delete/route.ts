import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { serviceClient, serviceConfigured } from "@/lib/server/service";
import { deleteUserFiles } from "@/lib/server/files";

/** Permanently deletes the signed in account. Refused while an order is still in progress. */
export async function POST() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!serviceConfigured()) return NextResponse.json({ error: "Account deletion is not set up on this server." }, { status: 503 });

  const live = ["pending_payment", "paid", "packed", "shipped", "delivered", "refund_requested"];
  const { count: asBuyer } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("buyer_id", user.id).in("status", live);
  const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
  let asSeller = 0;
  if (store) {
    const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).in("status", live);
    asSeller = count || 0;
  }
  if ((asBuyer || 0) + asSeller > 0) {
    return NextResponse.json({ error: "You still have orders in progress. Finish or cancel them first, then delete your account." }, { status: 409 });
  }
  const { error } = await serviceClient().auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // The account is gone, so remove its uploads too. A storage problem must not undo a deletion that already happened.
  await deleteUserFiles(user.id).catch(() => {});
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}

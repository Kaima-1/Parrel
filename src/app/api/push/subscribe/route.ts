import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { serviceClient } from "@/lib/server/service";

export const dynamic = "force-dynamic";

async function currentUser() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Saves this device so it can receive alerts. The device belongs to whoever is signed in right now. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 2048 || typeof p256dh !== "string" || typeof auth !== "string") {
    return NextResponse.json({ error: "That device could not be registered." }, { status: 400 });
  }
  // The same device can move between accounts, so the endpoint decides the row and the newest owner wins
  const { error } = await serviceClient().from("push_subscriptions").upsert(
    { user_id: user.id, endpoint, p256dh, auth, user_agent: (req.headers.get("user-agent") || "").slice(0, 300), last_seen_at: new Date().toISOString() },
    { onConflict: "endpoint" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Removes this device. */
export async function DELETE(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return NextResponse.json({ error: "Missing device." }, { status: 400 });
  await serviceClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}

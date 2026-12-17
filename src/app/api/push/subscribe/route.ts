import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/server/service";
import { requireUser } from "@/lib/server/auth";
import { isAllowedPushEndpoint } from "@/lib/server/pushEndpoint";

export const dynamic = "force-dynamic";

/** Saves this device so it can receive alerts. The device belongs to whoever is signed in right now. */
export async function POST(req: Request) {
  const { user, error } = await requireUser({ message: "Sign in first." });
  if (error) return error;
  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (typeof endpoint !== "string" || endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint) || typeof p256dh !== "string" || p256dh.length > 200 || typeof auth !== "string" || auth.length > 100) {
    return NextResponse.json({ error: "That device could not be registered." }, { status: 400 });
  }
  // The same device can move between accounts, so the endpoint decides the row and the newest owner wins
  const { error: dbError } = await serviceClient().from("push_subscriptions").upsert(
    { user_id: user.id, endpoint, p256dh, auth, user_agent: (req.headers.get("user-agent") || "").slice(0, 300), last_seen_at: new Date().toISOString() },
    { onConflict: "endpoint" }
  );
  if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Removes this device. */
export async function DELETE(req: Request) {
  const { user, error } = await requireUser({ message: "Sign in first." });
  if (error) return error;
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return NextResponse.json({ error: "Missing device." }, { status: 400 });
  await serviceClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
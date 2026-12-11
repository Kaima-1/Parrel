import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { serviceClient } from "@/lib/server/service";
import { flushPushQueue, pushConfigured } from "@/lib/server/push";

export const dynamic = "force-dynamic";

/** Sends a test alert to the signed in person's own devices. */
export async function POST() {
  const { user, error } = await requireUser({ message: "Sign in first." });
  if (error) return error;
  if (!pushConfigured()) return NextResponse.json({ error: "Alerts are not set up on the server yet." }, { status: 503 });
  const svc = serviceClient();
  const { count } = await svc.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if (!count) return NextResponse.json({ error: "No device is registered yet." }, { status: 400 });
  await svc.from("push_queue").insert({ user_id: user.id, title: "Parrel", body: "Alerts are working on this device.", url: "/settings/notifications", tag: "test" });
  const result = await flushPushQueue();
  return NextResponse.json({ ok: true, ...result });
}

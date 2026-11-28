import { NextResponse } from "next/server";
import { cronAuthorized, serviceClient } from "@/lib/server/service";
import { flushPushQueue } from "@/lib/server/push";
import { flushEmailQueue } from "@/lib/server/email";
import { flushFileCleanup } from "@/lib/server/files";

/** Cancels orders unpaid after 30 minutes, completes orders nobody reported a problem with, and runs the queues. Called every 10 minutes. */
async function run(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await serviceClient().rpc("run_order_maintenance");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // Monday morning summary for sellers. It acts once a week, and its notifications go out with the emails below.
  await serviceClient().rpc("send_weekly_seller_digest");
  // Once a day: remove old notifications and fixed errors so the free database stays small
  await serviceClient().rpc("run_data_retention");
  // Safety net: deliver any alerts that were not sent right away
  await flushPushQueue().catch(() => {});
  await flushEmailQueue().catch(() => {});
  await flushFileCleanup().catch(() => {});
  return NextResponse.json(data);
}
export const GET = run;
export const POST = run;

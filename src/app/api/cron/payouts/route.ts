import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/server/service";
import { processPayouts } from "@/lib/server/payouts";

/** Pays every store its available balance. Called weekly. */
async function run(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ payouts: await processPayouts() });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 500 });
  }
}
export const GET = run;
export const POST = run;

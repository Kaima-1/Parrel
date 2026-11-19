import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { cronAuthorized } from "@/lib/server/service";
import { flushPushQueue } from "@/lib/server/push";

export const dynamic = "force-dynamic";

let last = 0;

/** Delivers waiting alerts. The app calls this right after a message or an order action, and the scheduled job calls it as a safety net. */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) {
    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (Date.now() - last < 700) return NextResponse.json({ throttled: true });
  last = Date.now();
  try {
    return NextResponse.json(await flushPushQueue());
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Could not send alerts." }, { status: 500 });
  }
}

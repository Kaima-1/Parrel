import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Used by uptime checks and by the daily keep alive job so the free database never pauses. */
export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("platform_settings").select("key").limit(1);
    if (error) throw error;
    return NextResponse.json({ ok: true, time: new Date().toISOString() });
  } catch (err) {
    console.error("health check failed", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
export const dynamic = "force-dynamic";

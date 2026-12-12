import { NextResponse } from "next/server";
import { paystackConfigured, paystackFetch } from "@/lib/server/paystack";

export async function GET() {
  if (!paystackConfigured()) return NextResponse.json({ configured: false, banks: [] });
  try {
    const res: any = await paystackFetch("/bank?country=nigeria&perPage=100");
    const banks = (res.data || []).filter((b: any) => b.active !== false).map((b: any) => ({ name: b.name, code: b.code }));
    return NextResponse.json({ configured: true, banks }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (err) {
    console.error("bank list failed", err);
    return NextResponse.json({ configured: true, banks: [] }, { status: 502 });
  }
}

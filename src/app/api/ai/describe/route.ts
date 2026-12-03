import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// Seller description assistant. Off until ANTHROPIC_API_KEY is set. Each person gets a daily allowance (script 128).
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT || 10);
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: "The AI helper is not switched on yet." }, { status: 501 });
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const title = clip(body?.title, 120);
  if (title.length < 3) return NextResponse.json({ error: "Add a product title first." }, { status: 400 });
  const details = [["Category", clip(body?.category, 40)], ["Brand", clip(body?.brand, 60)], ["Notes from the seller", clip(body?.notes, 400)]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");

  const { data: allowed, error: qErr } = await sb.rpc("ai_use", { p_limit: DAILY_LIMIT });
  if (qErr) return NextResponse.json({ error: "The AI helper is not set up yet." }, { status: 501 });
  if (!allowed) return NextResponse.json({ error: "You have used today's AI suggestions. Try again tomorrow." }, { status: 429 });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model: process.env.AI_MODEL || "claude-haiku-5-5",
      max_tokens: 350,
      system: "You write product descriptions for a Nigerian fashion marketplace. Plain, honest, friendly. 2 short paragraphs, under 120 words. Mention only facts the seller gave you. Never invent sizes, materials, prices or claims. No emojis, no hashtags, no headings.",
      messages: [{ role: "user", content: `Product: ${title}\n${details}\n\nWrite the description.` }],
    }),
  }).catch(() => null);
  if (!res || !res.ok) return NextResponse.json({ error: "The AI helper is busy. Try again in a moment." }, { status: 502 });
  const out = await res.json().catch(() => null);
  const text = clip((out?.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n"), 1200);
  if (!text) return NextResponse.json({ error: "No suggestion came back." }, { status: 502 });
  return NextResponse.json({ text: (out.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim().slice(0, 1200) });
}

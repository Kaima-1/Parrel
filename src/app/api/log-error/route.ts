import { NextResponse } from "next/server";
import { serviceClient, serviceConfigured } from "@/lib/server/service";

async function fingerprint(message: string, stack: string) {
  const firstFrame = (stack.split("\n").find((l) => l.includes("at ") || l.includes("@")) || "").trim().slice(0, 200);
  const bytes = new TextEncoder().encode(`${message.slice(0, 200)}|${firstFrame}`);
  const hash = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Receives an error report from the app. Open to everyone, so it is strict about size and the database caps how many different errors it keeps. */
export async function POST(req: Request) {
  if (!serviceConfigured()) return new NextResponse(null, { status: 204 });
  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > 10_000) return new NextResponse(null, { status: 204 });
  let body: any;
  try { body = JSON.parse(raw); } catch { return new NextResponse(null, { status: 204 }); }
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (message.length < 3) return new NextResponse(null, { status: 204 });
  const stack = typeof body?.stack === "string" ? body.stack : "";
  const url = typeof body?.url === "string" ? body.url : "";
  await serviceClient().rpc("log_client_error", {
    p_fingerprint: await fingerprint(message, stack),
    p_message: message,
    p_stack: stack,
    p_url: url,
    p_agent: req.headers.get("user-agent") || "",
  });
  return new NextResponse(null, { status: 204 });
}

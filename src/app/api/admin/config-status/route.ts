import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Tells an admin which parts of the setup are filled in. It returns yes or no only, never a value. */
export async function GET() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Admins only." }, { status: 403 });

  const has = (...names: string[]) => names.every((n) => !!process.env[n]);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  return NextResponse.json({
    items: [
      { key: "service", label: "Server key for Supabase", ok: has("SUPABASE_SERVICE_ROLE_KEY"), why: "Payments, emails, file cleanup and account deletion need it." },
      { key: "site", label: "Public site address", ok: !!site && !site.includes("localhost"), why: "Emails and the sitemap use it for links." },
      { key: "files", label: "File storage (R2)", ok: has("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"), why: "Uploads and file cleanup." },
      { key: "cron", label: "Scheduled job secret", ok: has("CRON_SECRET"), why: "The 10 minute maintenance job cannot start without it." },
      { key: "email", label: "Order emails (Resend)", ok: has("RESEND_API_KEY", "EMAIL_FROM"), why: "Without it, no emails go out. Notices inside the app still work." },
      { key: "push", label: "Push alerts", ok: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"), why: "Phone alerts for orders and messages." },
      { key: "paystack", label: "Paystack payments", ok: has("PAYSTACK_SECRET_KEY"), why: "Checkout cannot take payment without it." },
    ],
  });
}

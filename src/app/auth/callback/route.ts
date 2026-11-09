import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

// Google (and any other OAuth provider) sends people back here with a one time code
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") || "/";
  
  // Only allow redirects inside this site
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code`);

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  
  if (error) return NextResponse.redirect(`${origin}/login?error=oauth_failed`);

  // --- NGROK FIX ---
  // Determine if we are on Ngrok by checking headers
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  
  // If we are testing locally with Ngrok, use the Ngrok URL. Otherwise, use default.
  const finalOrigin = isLocalEnv && forwardedHost 
    ? `https://${forwardedHost}` 
    : origin;

  // First time Google users still have a placeholder username, so they finish their profile first
  const { data: { user } } = await supabase.auth.getUser();
  
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle();
    
    if (!profile || profile.username?.startsWith("user_")) {
      return NextResponse.redirect(`${finalOrigin}/onboarding?next=${encodeURIComponent(next)}`);
    }
  }
  
  return NextResponse.redirect(`${finalOrigin}${next}`);
}
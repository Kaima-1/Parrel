import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

type SupabaseClient = Awaited<ReturnType<typeof createServerSupabase>>;

interface RequireOptions {
  message?: string;
}

type RequireResult =
  | { error: Response; supabase: SupabaseClient; user: null }
  | { error: null; supabase: SupabaseClient; user: User };

/**
 * Authenticate the current user via cookie.
 * When unauthenticated, `{ error }` is a 401 Response, so routes can:
 *   const { user, error } = await requireUser();
 *   if (error) return error;
 */
export async function requireUser(opts?: RequireOptions): Promise<RequireResult> {
  const message = opts?.message ?? "Please sign in.";
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: message }, { status: 401 }), supabase, user: null };
  }
  return { error: null, supabase, user };
}

/**
 * Authenticate the current user and verify admin status.
 * Returns a 401 or 403 Response in `{ error }` when the checks fail.
 */
export async function requireAdmin(opts?: RequireOptions): Promise<RequireResult> {
  const message = opts?.message ?? "Admins only.";
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: message }, { status: 401 }), supabase, user: null };
  }
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) {
    return { error: NextResponse.json({ error: message }, { status: 403 }), supabase, user: null };
  }
  return { error: null, supabase, user };
}

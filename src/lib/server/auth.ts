import { NextResponse } from "next/server";
import { createServerSupabase, withTokenClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

type SupabaseClient = Awaited<ReturnType<typeof createServerSupabase>>;
type TokenClient = ReturnType<typeof withTokenClient>;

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

type BearerResult =
  | { error: Response; supabase: null; user: null }
  | { error: null; supabase: TokenClient; user: User };

/**
 * Authenticate a request that carries `Authorization: Bearer <access token>`. Used by routes the browser calls
 * with an upload or fetch helper that cannot send cookies (uploads, imports, AI).
 */
export async function requireBearerUser(req: Request, opts?: RequireOptions): Promise<BearerResult> {
  const message = opts?.message ?? "Please sign in.";
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { error: NextResponse.json({ error: message }, { status: 401 }), supabase: null, user: null };
  const supabase = withTokenClient(token);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return { error: NextResponse.json({ error: message }, { status: 401 }), supabase: null, user: null };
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

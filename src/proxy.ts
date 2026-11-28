import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// Headers that make the browser safer on every page: no content type guessing, no framing by other sites,
// no plugins, a smaller referrer, and HTTPS only. A strict script policy comes later, after it is tested on every page.
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self)',
  'Strict-Transport-Security': 'max-age=31536000',
  'Content-Security-Policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
}

export async function proxy(request: NextRequest) {
  const response = await updateSession(request)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value)
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
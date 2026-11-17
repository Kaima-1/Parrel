import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Reads and checks the login token locally instead of asking Supabase over the network on every page load.
  // (If the project still uses the legacy JWT secret, Supabase falls back to a network check automatically.)
  const { data: claimsData } = await supabase.auth.getClaims()
  const user = claimsData?.claims ?? null

  const path = request.nextUrl.pathname

  // Pages anyone can open without an account
  const PUBLIC_PREFIXES = ['/login', '/signup', '/auth', '/explore', '/product', '/cart', '/post', '/store', '/terms', '/privacy', '/guidelines', '/refund-policy', '/seller-policy', '/api', '/manifest.webmanifest', '/sw.js', '/offline']
  const isPublic = PUBLIC_PREFIXES.some((prefix) => path === prefix || path.startsWith(prefix + '/')) && !path.startsWith('/store/create')

  if (!user) {
    // Guests land on Explore instead of the personal home feed
    if (path === '/') {
      const url = request.nextUrl.clone()
      url.pathname = '/explore'
      return NextResponse.redirect(url)
    }
    // Anything personal (profile, chat, checkout, dashboard...) asks them to log in, then brings them back
    if (!isPublic) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

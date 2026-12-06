import { createBrowserClient } from '@supabase/ssr'
import { withSessionCache } from '@/lib/sessionCache'

// After a write that can create an alert (a chat message, a notification, an order action), ask the server to deliver
// any waiting alerts. Delayed a little and limited, so a burst of writes causes one call.
const ALERT_WRITES = /\/rest\/v1\/(messages|notifications|orders|rpc\/[a-z_]*(order|dispute|refund|payout|ship|deliver|cancel|confirm|checkout)[a-z_]*)(\?|\/|$)/i
let nudgeTimer: ReturnType<typeof setTimeout> | null = null
let lastNudge = 0

function nudgePush() {
  if (typeof window === 'undefined' || nudgeTimer) return
  const wait = Math.max(300, 1500 - (Date.now() - lastNudge))
  nudgeTimer = setTimeout(() => {
    nudgeTimer = null
    lastNudge = Date.now()
    fetch('/api/push/flush', { method: 'POST', keepalive: true }).catch(() => {})
  }, wait)
}

const nudgingFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init)
  try {
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (res.ok && method !== 'GET' && method !== 'HEAD' && ALERT_WRITES.test(url)) nudgePush()
  } catch {
    /* alerts are a bonus, never a reason for a request to fail */
  }
  return res
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { fetch: withSessionCache(nudgingFetch) } }
  )
}

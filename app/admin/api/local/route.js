import { randomBytes } from 'node:crypto'
import { createSession, verifyPassword } from '@/lib/admin'
import { consume } from '@/lib/rate-limit'

// The displayed ID identifies the browser request. Only the original tab knows
// the claim token. Approval requires the same password as a regular login.
const pending = globalThis[Symbol.for('portfolio.localLogin')] ??= new Map()
const headers = { 'Cache-Control': 'no-store' }
const empty = status => new Response(null, { status, headers })

export async function POST(req) {
  if (process.env.NODE_ENV !== 'development' || req.headers.get('host') !== '127.0.0.1:3210') return empty(404)
  if (req.headers.get('x-admin') !== '1') return empty(403)
  const origin = req.headers.get('origin')
  if (origin && origin !== 'http://127.0.0.1:3210') return empty(403)

  for (const [id, request] of pending) if (request.until <= Date.now()) pending.delete(id)
  const action = req.headers.get('x-local-action')
  if (action === 'start') {
    if (!consume('local-login', { limit: 12, windowMs: 60000 }).allowed) return empty(429)
    const id = randomBytes(8).toString('hex')
    const claim = randomBytes(32).toString('hex')
    pending.set(id, { claim, until: Date.now() + 120000, approved: false })
    return Response.json({ id, claim }, { headers })
  }

  const id = req.headers.get('x-local-id')
  const request = pending.get(id)
  if (!request) return empty(410)
  if (action === 'approve') {
    const denied = await verifyPassword(req)
    if (denied) return denied
    request.approved = true
    return empty(204)
  }
  if (action !== 'claim' || req.headers.get('x-local-claim') !== request.claim) return empty(403)
  if (!request.approved) return empty(202)
  pending.delete(id)
  return createSession(req)
}

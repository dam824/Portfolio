import { recordVisit } from '@/lib/analytics.mjs'
import { consume } from '@/lib/rate-limit'

const headers = { 'Cache-Control': 'private, no-store' }
const response = status => new Response(null, { status, headers })

export async function POST(req) {
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return response(403)
  if (req.headers.get('dnt') === '1' || req.headers.get('sec-gpc') === '1') return response(204)
  if (!req.body || req.headers.get('content-type') !== 'application/json') return response(415)
  if (!consume('cv-events', { limit: 500, windowMs: 60000 }).allowed) return response(429)

  const chunks = []
  let size = 0
  for await (const chunk of req.body) {
    size += chunk.length
    if (size > 1024) return response(413)
    chunks.push(chunk)
  }
  let event
  try {
    event = JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    return response(400)
  }
  return response(recordVisit(event) ? 204 : 400)
}

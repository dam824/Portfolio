import { requireAdmin } from '@/lib/admin'
import { report } from '@/lib/analytics.mjs'

const headers = { 'Cache-Control': 'private, no-store' }
const response = status => new Response(null, { status, headers })

export async function GET(req) {
  const denied = requireAdmin(req)
  if (denied) return denied
  const params = new URL(req.url).searchParams
  const days = Number(params.get('days') || 30)
  const type = params.get('type') || 'all'
  if (![7, 30, 90].includes(days) || !['all', 'fullstack', 'wordpress'].includes(type)) return response(400)
  return Response.json(report(days, type), { headers })
}

import { requireAdmin } from '@/lib/admin'
export { login as POST, logout as DELETE } from '@/lib/admin'

export function PATCH(req) {
  return requireAdmin(req) || new Response(null, { status: 204 })
}

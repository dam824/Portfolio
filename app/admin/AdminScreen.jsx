import { cookies } from 'next/headers'
import { isAdmin } from '@/lib/admin'
import { Login, Workspace } from './Workspace'

// Only render a demo with public examples. Never create an admin session for it.
export default async function AdminScreen({ searchParams, children }) {
  const local = process.env.NODE_ENV === 'development'
  const demo = local && (await searchParams).demo === '1'
  if (!demo && !isAdmin(await cookies())) return <Login expectedLength={local ? process.env.CV_ADMIN_PASSWORD?.length : undefined} />
  return <Workspace demo={demo} key={demo ? 'demo' : 'admin'}>{children(demo)}</Workspace>
}

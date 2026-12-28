import { createHash, randomBytes } from 'node:crypto'
import { getClientIp } from '@/lib/client-ip'
import { consume } from '@/lib/rate-limit'
import { configured, matchesPassword } from './admin-password.mjs'
import { acceptsMutation, activeSession, lifetime } from './admin-policy.mjs'

// A restart revokes all sessions. Only a digest of each bearer token is stored.
const sessions = globalThis[Symbol.for('portfolio.adminSessions')] ??= new Map()
const production = process.env.NODE_ENV === 'production'
const cookie = production ? '__Host-portfolio' : 'portfolio-dev'
const digest = value => createHash('sha256').update(value).digest('hex')
const sessionKey = cookies => digest(cookies.get(cookie)?.value || '')
const message = (status, text, headers = {}) => new Response(text, {
  status, headers: { 'Cache-Control': 'private, no-store', ...headers },
})

export function isAdmin(cookies, touch = true) {
  const key = sessionKey(cookies)
  const session = sessions.get(key)
  const now = Date.now()
  if (!activeSession(session, now)) {
    sessions.delete(key)
    return false
  }
  if (touch) session.last = now
  return true
}

function allowed(req) {
  return acceptsMutation(req.headers, production, process.env.ADMIN_ORIGINS)
}

export function requireAdmin(req) {
  const mutation = !['GET', 'HEAD'].includes(req.method)
  if (mutation && !allowed(req)) return message(403, 'Origine de la requête refusée.')
  // Automatic statistics refreshes must not prolong idle sessions.
  if (!isAdmin(req.cookies, mutation)) return message(401, 'Session expirée. Reconnecte-toi.')
  return null
}

function sessionResponse(token) {
  const secure = production ? '; Secure' : ''
  return message(204, null, {
    'Set-Cookie': cookie + '=' + token + '; Max-Age=' + (token ? lifetime : 0) + '; HttpOnly; SameSite=Strict; Path=/' + secure,
  })
}

export function logout(req) {
  if (!allowed(req)) return message(403, 'Requête refusée.')
  sessions.delete(sessionKey(req.cookies))
  return sessionResponse('')
}

export async function verifyPassword(req) {
  if (!allowed(req)) return message(403, 'Connexion refusée. Vérifie le domaine et HTTPS.')
  if (!configured(process.env)) return message(503, 'Accès administrateur non configuré.')
  for (const [key, limit] of [['login:' + getClientIp(req), 8], ['admin-total', 36]]) {
    const rate = consume(key, { limit, windowMs: 60000 })
    if (!rate.allowed) return message(429, 'Trop de tentatives. Réessaie dans une minute.', {
      'Retry-After': String(rate.retryAfter),
    })
  }
  if (!req.body) return message(400, 'Mot de passe requis.')
  const parts = []
  let size = 0
  for await (const chunk of req.body) {
    size += chunk.length
    if (size > 1024) return message(413, 'Mot de passe trop long.')
    parts.push(chunk)
  }
  if (!await matchesPassword(Buffer.concat(parts), process.env)) return message(401, 'Mot de passe incorrect.')
  return null
}

export async function login(req) {
  return await verifyPassword(req) || createSession(req)
}

export function createSession(req) {
  const now = Date.now()
  for (const [key, session] of sessions) if (!activeSession(session, now)) sessions.delete(key)
  sessions.delete(sessionKey(req.cookies))
  if (sessions.size >= 16) sessions.delete(sessions.keys().next().value)
  const token = randomBytes(32).toString('hex')
  sessions.set(digest(token), { last: now, expires: now + lifetime * 1000 })
  return sessionResponse(token)
}

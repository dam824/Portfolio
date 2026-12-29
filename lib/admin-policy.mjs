export const lifetime = 8 * 60 * 60
export const idle = 30 * 60 * 1000

export function activeSession(session, now) {
  return !!session && now < session.expires && now - session.last < idle
}

export function acceptsMutation(headers, production, origins = '') {
  if (headers.get('x-admin') !== '1') return false
  const site = headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const origin = headers.get('origin')
  const host = headers.get('host')
  if (!production) return !origin || origin === 'http://' + host || origin === 'https://' + host
  if (!host || origin !== 'https://' + host) return false
  return !origins || origins.split(',').some(entry => entry.trim() === origin)
}

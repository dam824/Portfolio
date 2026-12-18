const GUARD_KEY = Symbol.for('portfolio.clientIpGuard');
const INTERNAL_HEADER = 'x-portfolio-client-ip';

/**
 * IP du visiteur pour une requête de route handler.
 * - Vercel : `x-vercel-forwarded-for`, réécrit par la plateforme (non falsifiable).
 * - Serveur Node (NAS / Docker) : valeur posée par lib/client-ip-guard.cjs,
 *   acceptée uniquement si elle porte le jeton secret du processus.
 */
export function getClientIp(request) {
  if (process.env.VERCEL === '1') {
    const v = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-real-ip');
    if (v) return v.split(',')[0].trim();
  }
  const guard = globalThis[GUARD_KEY];
  const raw = request.headers.get(INTERNAL_HEADER);
  if (guard && raw) {
    const sep = raw.indexOf('|');
    if (sep > 0 && raw.slice(0, sep) === guard.token) return raw.slice(sep + 1);
  }
  return 'unknown';
}

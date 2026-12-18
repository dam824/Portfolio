// Limiteur en mémoire à fenêtre glissante (aucun service externe).
// Adapté à une instance unique (conteneur NAS). Sur Vercel, chaque instance
// serverless possède sa propre mémoire : la limite y est indicative.
const STORE_KEY = Symbol.for('portfolio.rateLimitStore');
const store = (globalThis[STORE_KEY] ??= new Map());
const MAX_KEYS = 10_000;

function prune(now) {
  for (const [key, hits] of store) {
    if (!hits.length || hits[hits.length - 1] <= now) store.delete(key);
  }
}

/**
 * Enregistre une tentative pour `key`.
 * @returns {{ allowed: boolean, remaining: number, retryAfter: number }} retryAfter en secondes
 */
export function consume(key, { limit, windowMs, now = Date.now() }) {
  if (store.size > MAX_KEYS) prune(now);
  // on conserve la date d'expiration de chaque tentative
  const hits = (store.get(key) ?? []).filter((expiresAt) => expiresAt > now);
  if (hits.length >= limit) {
    store.set(key, hits);
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((hits[0] - now) / 1000)) };
  }
  hits.push(now + windowMs);
  store.set(key, hits);
  return { allowed: true, remaining: limit - hits.length, retryAfter: 0 };
}

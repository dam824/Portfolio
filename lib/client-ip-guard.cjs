/**
 * Détermination fiable de l'IP cliente (Node.js, sans dépendance).
 *
 * Next.js ne transmet pas l'adresse de la socket aux route handlers, et
 * `x-forwarded-for` n'est complété par Next que s'il est absent : il est donc
 * falsifiable. Ce garde intercepte chaque requête HTTP au niveau du serveur
 * Node, AVANT Next.js :
 *
 *  1. il lit l'adresse réelle de la socket (pair TCP) ;
 *  2. il ne fait confiance à `CF-Connecting-IP` que si ce pair figure dans
 *     TRUSTED_PROXY_IPS (ex. le conteneur cloudflared) ;
 *  3. il supprime toute valeur de l'en-tête interne envoyée par le client et
 *     le réécrit sous la forme `<jeton>|<ip>`, le jeton étant aléatoire et
 *     propre au processus : un en-tête forgé de l'extérieur est ignoré.
 *
 * Chargé via instrumentation.js (next start / next dev) et, dans l'image
 * Docker, dès le démarrage via NODE_OPTIONS=--require.
 */
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');

const STATE_KEY = Symbol.for('portfolio.clientIpGuard');
const INTERNAL_HEADER = 'x-portfolio-client-ip';
const DEFAULT_TRUSTED = '127.0.0.1/8,::1/128';

function normalizeIp(ip) {
  if (typeof ip !== 'string') return null;
  let v = ip.trim();
  if (v.startsWith('::ffff:') && net.isIPv4(v.slice(7))) v = v.slice(7);
  return net.isIP(v) ? v : null;
}

function buildTrustedList(spec) {
  const list = new net.BlockList();
  for (const raw of String(spec).split(',').map((s) => s.trim()).filter(Boolean)) {
    const [addr, bits] = raw.split('/');
    const ip = normalizeIp(addr);
    if (!ip) continue;
    const type = net.isIPv6(ip) ? 'ipv6' : 'ipv4';
    if (bits !== undefined) list.addSubnet(ip, Number(bits), type);
    else list.addAddress(ip, type);
  }
  return list;
}

function isTrusted(list, ip) {
  return !!ip && list.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
}

/** IP retenue pour une requête, à partir du pair TCP et des en-têtes. */
function resolveClientIp(remoteAddress, headers, trustedList) {
  const peer = normalizeIp(remoteAddress);
  if (peer && isTrusted(trustedList, peer)) {
    const cf = headers['cf-connecting-ip'];
    const cfIp = normalizeIp(Array.isArray(cf) ? cf[0] : cf);
    if (cfIp) return cfIp;
  }
  return peer || 'unknown';
}

function installClientIpGuard() {
  if (globalThis[STATE_KEY]) return globalThis[STATE_KEY];
  const state = {
    token: crypto.randomBytes(24).toString('hex'),
    header: INTERNAL_HEADER,
  };
  const trustedList = buildTrustedList(process.env.TRUSTED_PROXY_IPS || DEFAULT_TRUSTED);

  const originalEmit = http.Server.prototype.emit;
  http.Server.prototype.emit = function patchedEmit(event, req) {
    if (event === 'request' && req && req.headers) {
      delete req.headers[INTERNAL_HEADER];
      const ip = resolveClientIp(req.socket && req.socket.remoteAddress, req.headers, trustedList);
      req.headers[INTERNAL_HEADER] = `${state.token}|${ip}`;
    }
    return originalEmit.apply(this, arguments);
  };

  globalThis[STATE_KEY] = state;
  return state;
}

module.exports = { installClientIpGuard, resolveClientIp, buildTrustedList, normalizeIp, STATE_KEY, INTERNAL_HEADER };

// Chargement via `node --require` : installation immédiate.
if (require.main !== module && process.env.NEXT_RUNTIME !== 'edge') {
  installClientIpGuard();
}

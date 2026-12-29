import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const settings = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const digest = value => createHash('sha256').update(value).digest()
const format = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/

export async function hashAdminPassword(secret) {
  if (secret.trim().length < 24 || Buffer.byteLength(secret) > 1024) {
    throw new Error('Choisis un mot de passe de 24 caractères minimum et 1 024 octets maximum.')
  }
  const salt = randomBytes(16)
  const key = await derive(secret, salt, 32, settings)
  return 'scrypt-v1:' + salt.toString('hex') + ':' + key.toString('hex')
}

export function configured({ CV_ADMIN_PASSWORD_HASH: hash, CV_ADMIN_PASSWORD: secret }) {
  // A malformed hash must not reactivate an older plain-text password.
  return hash ? format.test(hash) : Boolean(secret && secret.trim().length >= 24 && Buffer.byteLength(secret) <= 1024)
}

export async function matchesPassword(input, env) {
  if (!configured(env)) return false
  if (!env.CV_ADMIN_PASSWORD_HASH) return timingSafeEqual(digest(input), digest(env.CV_ADMIN_PASSWORD))
  const [, salt, key] = env.CV_ADMIN_PASSWORD_HASH.match(format)
  const actual = await derive(input, Buffer.from(salt, 'hex'), 32, settings)
  return timingSafeEqual(actual, Buffer.from(key, 'hex'))
}

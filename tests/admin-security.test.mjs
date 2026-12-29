import test from 'node:test'
import assert from 'node:assert/strict'
import { acceptsMutation, activeSession, idle, lifetime } from '../lib/admin-policy.mjs'
import { configured, matchesPassword, hashAdminPassword } from '../lib/admin-password.mjs'

test('Le hash du serveur a priorité, y compris si sa configuration est cassée', async () => {
  const secret = 'test long sans lien avec le vrai secret'
  const env = { CV_ADMIN_PASSWORD: 'ancienne valeur suffisamment longue' }
  assert.equal(await matchesPassword(env.CV_ADMIN_PASSWORD, env), true)
  assert.equal(configured({}), false)
  await assert.rejects(hashAdminPassword('trop court'))
  env.CV_ADMIN_PASSWORD_HASH = 'invalide'
  assert.equal(await matchesPassword(env.CV_ADMIN_PASSWORD, env), false)
  env.CV_ADMIN_PASSWORD_HASH = await hashAdminPassword(secret)
  assert.equal(await matchesPassword(Buffer.from(secret), env), true)
  assert.equal(await matchesPassword(env.CV_ADMIN_PASSWORD, env), false)
})

test('Un changement en production exige une requête HTTPS du domaine autorisé', () => {
  const valid = { host:'site.test', origin:'https://site.test', 'x-admin':'1' }
  const allowed = (changes, origins='https://site.test') =>
    acceptsMutation(new Headers({ ...valid, ...changes }), true, origins)
  assert.equal(allowed({}), true)
  assert.equal(allowed({}, 'https://other.test'), false)
  for (const changes of [{origin:'null'}, {origin:'http://site.test'}, {host:'other.test'},
    {'x-admin':''}, {'sec-fetch-site':'same-site'}, {'sec-fetch-site':'cross-site'}]) {
    assert.equal(allowed(changes), false)
  }
  assert.equal(acceptsMutation(new Headers({'x-admin':'1'}), true), false)
})

test('Expiration après 30 minutes sans interaction ou 8 heures depuis la connexion', () => {
  const expires = lifetime * 1000
  assert.equal(activeSession(undefined, 0), false)
  assert.equal(activeSession({ last:0, expires }, idle - 1), true)
  assert.equal(activeSession({ last:0, expires }, idle), false)
  assert.equal(activeSession({ last:expires - 1, expires }, expires), false)
})

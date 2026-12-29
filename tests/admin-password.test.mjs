import test from 'node:test'
import assert from 'node:assert/strict'
import { passwordFromInput } from '../app/admin/password.mjs'

test('Connexion avec la valeur ou une ligne copiée depuis .env.local', () => {
  const value = 'valeur-de-test+avec=signes'
  for (const input of [
    value, '  ' + value + '\t', 'CV_ADMIN_PASSWORD=' + value + '\r\n',
    'export CV_ADMIN_PASSWORD = "' + value + '"',
    "CV_ADMIN_PASSWORD='" + value + "'",
    'AUTRE=exemple\nCV_ADMIN_PASSWORD=' + value + '\nFIN=autre',
  ]) assert.equal(passwordFromInput(input), value)
  assert.equal(passwordFromInput('CV_ADMIN_PASSWORD='), '')
  assert.equal(passwordFromInput('CV_ADMIN_PASSWORD=" avec espaces "'), ' avec espaces ')
})

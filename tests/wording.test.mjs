import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { defaults, fields } from '../lib/wording.mjs'
import { getWording, saveWording, validValues } from '../lib/wording-storage.mjs'

test('Le schéma des textes rejette les champs inattendus, vides ou invalides', () => {
  assert.ok(validValues(defaults))
  assert.equal(fields.length, Object.keys(defaults).length)
  assert.ok(!validValues({ ...defaults, extra: 'extra' }))
  assert.ok(!validValues({ ...defaults, greeting: '  ' }))
  assert.ok(!validValues({ ...defaults, greeting: 'Un\ntitre' }))
  assert.ok(!validValues({ ...defaults, intro: 'x'.repeat(3001) }))
  assert.ok(!validValues({ ...defaults, sendButton: 123 }))
  assert.ok(!validValues({ ...defaults, about: 'Texte\0' }))
})

test('Un seul onglet peut publier sur une révision donnée sans écraser un changement concurrent', async t => {
  const previous = process.env.CV_DIR
  const dir = await mkdtemp(path.join(os.tmpdir(), 'portfolio-wording-'))
  process.env.CV_DIR = dir
  t.after(async () => {
    if (previous === undefined) delete process.env.CV_DIR
    else process.env.CV_DIR = previous
    await rm(dir, { recursive: true, force: true })
  })
  const { values, revision } = await getWording()
  assert.deepEqual(values, defaults)
  const [first, stale] = await Promise.all([
    saveWording({ ...values, greeting: ' Hello ' }, revision),
    saveWording({ ...values, contactTitle: 'Second onglet' }, revision),
  ])
  assert.equal(stale, null)
  assert.equal(first.values.greeting, 'Hello')
  assert.notEqual(first.revision, revision)
  assert.deepEqual(await getWording(), first)
  assert.deepEqual(await readdir(dir), ['wording.json'])
})

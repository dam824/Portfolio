import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { issueVisit, recordVisit, report, validVisit } from '../lib/analytics.mjs'

const dir = mkdtempSync(path.join(tmpdir(), 'portfolio-analytics-'))
process.env.CV_DIR = dir
after(() => rmSync(dir, { recursive: true, force: true }))

test('Une visite est signée par type, de durée bornée et expire', () => {
  const now = Date.now()
  const event = { ...issueVisit('fullstack', now), opened: true, downloaded: false, seconds: 0 }
  assert.ok(validVisit(event, now))
  for (const change of [
    { type: 'wordpress' }, { signature: 'invalid' }, { seconds: -1 }, { seconds: 65 },
    { opened: false }, { downloaded: 'true' }, { seconds: 0.1 },
  ]) assert.equal(validVisit({ ...event, ...change }, now), false)
  assert.equal(validVisit(event, now + 7300000), false)
  assert.equal(validVisit({ ...event, seconds: 1801 }, now + 1850000), false)
})

test('Visites, téléchargements uniques, temps cumulés, heure de Paris et rétention', () => {
  // 29/03/2026, journée de 23 h en France.
  const now = Date.parse('2026-03-29T21:59:30.000Z')
  const event = (type, time) => ({
    ...issueVisit(type, time), opened: true, downloaded: false, seconds: 0,
  })
  const fs = event('fullstack', now)
  const wp = event('wordpress', now)
  const old = now - 7 * 86400000
  assert.ok(recordVisit(event('fullstack', old), old))
  assert.ok(recordVisit(fs, now))
  assert.ok(recordVisit({ ...wp, downloaded: true, opened: false }, now))
  assert.equal(report(7, 'all', now).current.downloads, 1)
  assert.equal(report(7, 'all', now).current.opens, 1)
  assert.ok(recordVisit(wp, now + 500))
  assert.ok(recordVisit({ ...fs, seconds: 18, downloaded: true }, now + 18000))
  assert.ok(recordVisit({ ...fs, seconds: 7 }, now + 20000))
  const all = report(7, 'all', now + 20000)
  assert.deepEqual(all.current, { opens: 2, downloads: 2, seconds: 18, avgSeconds: 9 })
  assert.equal(all.daily.length, 7)
  assert.equal(all.daily[6].date, '2026-03-29')
  assert.equal(all.daily[6].wordpress, 1)
  assert.equal(all.previous.opens, 1)
  assert.equal(all.recent[0].type, 'wordpress')
  assert.equal(all.recent[1].seconds, 18)
  const filtered = report(7, 'fullstack', now + 31000)
  assert.equal(filtered.daily[6].date, '2026-03-30')
  assert.equal(filtered.current.avgSeconds, 18)
  assert.equal(filtered.byType.wordpress.opens, 1)
  assert.equal(filtered.daily[5].wordpress, 0)
  assert.equal(filtered.recent.length, 1)
  const later = now + 181 * 86400000
  assert.equal(report(90, 'all', later).previous.opens, 0)
  assert.equal(report(7, 'all', now).current.opens, 0)
})

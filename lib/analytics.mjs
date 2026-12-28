import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' })
const types = ['fullstack', 'wordpress']

// A new page gets a short-lived proof, independent of the visitor's identity.
// A restart may invalidate an open tab but does not affect stored statistics.
const key = Symbol.for('portfolio.cv.analytics')
const state = globalThis[key] ??= { secret: randomBytes(32) }

function sign(type, id, issuedAt) {
  return createHmac('sha256', state.secret)
    .update(type + '.' + id + '.' + issuedAt)
    .digest('base64url')
}

export function issueVisit(type, now = Date.now()) {
  const id = randomUUID()
  return { type, id, issuedAt: now, signature: sign(type, id, now) }
}

export function validVisit(event, now = Date.now()) {
  if (!event || typeof event !== 'object') return false
  const { type, id, issuedAt, signature, opened, downloaded, seconds } = event
  if (!types.includes(type) || typeof id !== 'string' || id.length !== 36 ||
      !Number.isSafeInteger(issuedAt) || issuedAt > now || now - issuedAt > 7200000 ||
      typeof signature !== 'string' || Buffer.byteLength(signature) !== 43 ||
      typeof opened !== 'boolean' || typeof downloaded !== 'boolean' || (!opened && !downloaded) ||
      !Number.isSafeInteger(seconds) || seconds < 0 || seconds > 1800 ||
      (!opened && seconds !== 0) || seconds * 1000 > now - issuedAt + 1000) return false
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(type, id, issuedAt)))
}

// ISO dates are calendar labels. Subtracting days in UTC avoids DST offsets.
function pastDate(today, offset) {
  return new Date(Date.parse(today) - offset * 86400000).toISOString().slice(0, 10)
}

function database(today) {
  if (!state.db) {
    const dir = process.env.CV_DIR || path.resolve('.cv-data')
    mkdirSync(dir, { recursive: true })
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
    const db = new DatabaseSync(path.join(dir, 'analytics.sqlite'))
    db.exec(`
      PRAGMA busy_timeout = 1000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS visits (
        id TEXT PRIMARY KEY, type TEXT NOT NULL, day TEXT NOT NULL,
        opened INTEGER, seconds INTEGER NOT NULL, downloaded INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS visits_day ON visits(day);
    `)
    state.db = db
  }
  if (state.lastPurge !== today) {
    // At most two 90-day comparison periods, purged on the next access.
    state.db.prepare('DELETE FROM visits WHERE day < ?').run(pastDate(today, 179))
    state.lastPurge = today
  }
  return state.db
}

export function recordVisit(event, now = Date.now()) {
  if (!validVisit(event, now)) return false
  const { id, type, seconds, downloaded, opened } = event
  const today = day.format(now)
  // Cumulative counters tolerate duplicate and out-of-order beacons.
  database(today).prepare(`
    INSERT INTO visits (id, type, day, opened, seconds, downloaded) VALUES (?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET
      opened = coalesce(visits.opened, excluded.opened),
      seconds = max(visits.seconds, excluded.seconds),
      downloaded = max(visits.downloaded, excluded.downloaded)
  `).run(id, type, today, opened ? now : null, seconds, Number(downloaded))
  return true
}

function totals() {
  return { opens: 0, downloads: 0, seconds: 0, avgSeconds: 0 }
}

function add(target, row) {
  target.opens += row.opens
  target.downloads += row.downloads
  target.seconds += row.seconds
  target.avgSeconds = target.opens ? Math.round(target.seconds / target.opens) : 0
}

export function report(days, type, now = Date.now()) {
  const today = day.format(now)
  const db = database(today)
  const current = totals()
  const previous = totals()
  const byType = { fullstack: totals(), wordpress: totals() }
  const daily = Array.from({ length: days }, (_, i) => ({
    date: pastDate(today, days - 1 - i), fullstack: 0, wordpress: 0, ...totals(),
  }))
  const dates = new Map(daily.map(row => [row.date, row]))
  const rows = db.prepare(`
    SELECT day, type, count(opened) AS opens, sum(seconds) AS seconds, sum(downloaded) AS downloads
    FROM visits WHERE day BETWEEN ? AND ? GROUP BY day, type
  `).all(pastDate(today, 2 * days - 1), today)
  for (const row of rows) {
    const date = dates.get(row.day)
    if (date) add(byType[row.type], row)
    if (type !== 'all' && row.type !== type) continue
    if (date) {
      add(current, row)
      add(date, row)
      date[row.type] = row.opens
    } else add(previous, row)
  }
  const recent = db.prepare(`
    SELECT type, opened, seconds, downloaded FROM visits
    WHERE day BETWEEN ? AND ? AND (? = 'all' OR type = ?) AND opened IS NOT NULL
    ORDER BY opened DESC LIMIT 30
  `).all(daily[0].date, today, type, type).map(row => ({
    type: row.type, openedAt: new Date(row.opened).toISOString(),
    seconds: row.seconds, downloaded: Boolean(row.downloaded),
  }))
  return { days, type, current, previous, byType, daily, recent }
}

// Dev-only illustration for /admin?demo=1. Never written to the analytics store.
export function example() {
  const now = Date.now()
  const rows = []
  for (let d = 0; d < 180; d++) {
    const score = [4,8,7,10,6,6,4,5,8,10,8,7,13,16,11,8,8,12,10,9,13,15,12,14,20,19,15,13,18,16][29 - d % 30]
    const wp = [1,2,4,3,3,2,3,2,4,5,4,6,5,8,5,4,3,7,6,5,6,8,6,7,10,8,5,7,7,9][29 - d % 30]
    for (const [type, count] of [['fullstack', score], ['wordpress', wp]]) {
      const n = Math.round(count * (d >= 30 ? .82 : 1))
      for (let i = 0; i < n; i++) {
        const date = new Date(now - 86400000 * d)
        const offset = (type === 'wordpress' ? 41 : 13) + i * 51
        date.setUTCHours(21, 59 - offset)
        rows.push({ type, openedAt: new Date(Math.min(+date, now - 60000 * offset)).toISOString(),
          seconds: 12 + ((d + 21) * (i + 11) + offset) % (d >= 30 ? 202 : 248),
          downloaded: (d + i * 3 + offset) % 5 === 1 })
      }
    }
  }
  return rows.sort((a,b) => b.openedAt.localeCompare(a.openedAt))
}

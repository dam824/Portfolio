// Run only against the disposable CI container. This exercises real writes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const password = process.env.SMOKE_PASSWORD
assert.ok(password && password.length >= 24)
const base = 'http://127.0.0.1:' + (process.env.SMOKE_PORT || '3000')
async function check(path, status, options = {}) {
  const result = await fetch(base + path, { redirect:'manual', ...options })
  assert.equal(result.status, status, options.method + ' ' + path + ' returned ' + result.status)
  return result
}
const headers = { 'X-Admin': '1', Origin: base.replace('http:', 'https:') }
await check('/api/analytics',405)
await check('/api/cv/fullstack',405,{method:'PUT',body:'invalid'})
await check('/admin/api/session',403,{method:'POST',headers:{...headers,Origin:'https://example.org'},body:password})
await check('/admin/api/local',404,{method:'POST',headers:{...headers,'X-Local-Action':'start'}})
for (const path of ['/admin', '/admin/documents', '/admin/site']) {
  const page = await (await check(path+'?demo=1',200)).text()
  assert.match(page, /class="bo-login"/)
  assert.doesNotMatch(page, /class="bo-shell"/)
}
await check('/admin/api/analytics',401)
await check('/admin/api/wording',401)
await check('/admin/api/cv/wordpress',401,{method:'PUT',headers,body:'invalid'})
await check('/admin/api/session',403,{method:'POST',body:password})
await check('/admin/api/session',401,{method:'POST',headers,body:'invalid'})
const login = await check('/admin/api/session',204,{method:'POST',headers,body:password})
const cookie = login.headers.get('set-cookie')
assert.match(cookie,/HttpOnly/)
assert.match(cookie,/Secure/)
assert.match(cookie,/SameSite=Strict/)
assert.match(cookie,/^__Host-portfolio=/)
headers.Cookie = cookie.split(';')[0]
await check('/admin/api/session',204,{method:'PATCH',headers})
await check('/admin/api/session',403,{method:'DELETE',headers:{...headers, Origin:'https://example.org'}})
await check('/admin/api/analytics?days=90',200,{headers})
await check('/admin/api/analytics?days=2',400,{headers})
const snapshot = await (await check('/admin/api/wording',200,{headers})).json()
const update = { method:'PUT', headers:{...headers,'Content-Type':'application/json'},
  body: JSON.stringify({ ...snapshot, values:{ ...snapshot.values, greeting:'Portfolio CI 123' } }) }
await check('/admin/api/wording',200,update)
await check('/admin/api/wording',409,update)
assert.match(await (await check('/',200)).text(), /Portfolio CI 123/)
const sample = await readFile(new URL('../public/CV/Damien.pdf',import.meta.url))
const upload = {method:'PUT', headers:{...headers,'Content-Type':'application/pdf'},body:sample}
await check('/admin/api/cv/wordpress',422,{...upload,body:'invalid'})
await check('/admin/api/cv/wordpress',204,upload)
await check('/cv/wordpress',200)
assert.ok(Buffer.from(await (await check('/api/cv/wordpress',200)).arrayBuffer()).equals(sample))
await check('/admin/api/session',204,{method:'DELETE',headers})
await check('/admin/api/analytics',401,{headers})
console.log('Administration, publication, statistiques et déconnexion vérifiées.')

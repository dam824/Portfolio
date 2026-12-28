import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { hashAdminPassword } from '../lib/admin-password.mjs'

if (!process.stdin.isTTY) {
  console.error('Lance npm run admin:hash dans un terminal interactif.')
  process.exit(1)
}
const rl = createInterface({
  input: process.stdin, terminal: true,
  output: new Writable({ write(_chunk, _encoding, done) { done() } }),
})
rl.on('SIGINT', () => { rl.close(); process.exitCode = 1 })
try {
  process.stderr.write('Mot de passe du BO sur le NAS (24 caractères minimum, saisie masquée) : ')
  const password = await rl.question('')
  process.stderr.write('\nConfirme le mot de passe : ')
  const confirmation = await rl.question('')
  if (password !== confirmation) throw new Error('Les mots de passe diffèrent.')
  console.log('\nCV_ADMIN_PASSWORD_HASH=' + await hashAdminPassword(password))
} catch (error) {
  console.error('\n' + error.message)
  process.exitCode = 1
} finally {
  rl.close()
}

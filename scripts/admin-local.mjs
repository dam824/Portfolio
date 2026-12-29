import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

const id = process.argv[2]
if (!/^[0-9a-f]{16}$/.test(id || '')) {
  console.error('Ouvre http://127.0.0.1:3210/admin et choisis « Connexion via le terminal » pour obtenir la commande.')
  process.exit(1)
}
const { CV_ADMIN_PASSWORD } = parseEnv(await readFile(new URL('../.env.local', import.meta.url), 'utf8'))
if (!CV_ADMIN_PASSWORD) throw new Error('CV_ADMIN_PASSWORD est absent de .env.local.')
const response = await fetch('http://127.0.0.1:3210/admin/api/local', {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
  headers: { 'X-Admin': '1', 'X-Local-Action': 'approve', 'X-Local-Id': id },
  body: CV_ADMIN_PASSWORD,
})
if (response.status !== 204) {
  console.error(response.status === 410 ? 'Demande expirée. Relance la connexion dans le navigateur.'
    : 'Connexion refusée. Vérifie le serveur local et son fichier .env.local.')
  process.exit(1)
}
console.log('Connexion autorisée pour cet onglet. Retourne au back-office.')

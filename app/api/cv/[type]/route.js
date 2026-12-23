import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getClientIp } from '@/lib/client-ip'
import { consume } from '@/lib/rate-limit'

const labels = new Map([['fullstack', 'FullStack'], ['wordpress', 'WordPress']])
const limit = 5 * 1024 * 1024
const directory = () => process.env.CV_DIR || path.resolve('.cv-data')
const filename = type => path.join(directory(), type + '.pdf')
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
const error = (status, message) => new Response(message, { status, headers })
const hash = value => createHash('sha256').update(value).digest()

function authenticate(req) {
  const secret = process.env.CV_ADMIN_PASSWORD
  if (!secret || secret.length < 24) return error(503, 'Définis CV_ADMIN_PASSWORD sur le serveur (24 caractères minimum).')
  const rate = consume('cv:' + getClientIp(req), { limit: 15, windowMs: 60000 })
  if (!rate.allowed) return error(429, 'Trop de tentatives. Réessaie dans une minute.')
  if (!timingSafeEqual(hash(req.headers.get('authorization') || ''), hash('Bearer ' + encodeURIComponent(secret)))) {
    return error(401, 'Mot de passe incorrect.')
  }
}

export async function POST(req) {
  return authenticate(req) || new Response(null, { status: 204, headers })
}

export async function GET(req, { params }) {
  const { type } = await params
  if (!labels.has(type)) return error(404, 'CV introuvable.')
  let pdf
  try {
    pdf = await readFile(filename(type))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    if (type !== 'fullstack') return error(404, 'CV non publié.')
    pdf = await readFile(path.resolve('public/CV/Damien.pdf'))
  }
  return new Response(pdf, { headers: {
    ...headers,
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="CV_Damien_Dagory_' + labels.get(type) + '.pdf"',
    'X-Content-Type-Options': 'nosniff',
  } })
}

export async function PUT(req, { params }) {
  const denied = authenticate(req)
  if (denied) return denied
  const { type } = await params
  if (!labels.has(type)) return error(404, 'CV introuvable.')
  if (!req.body || req.headers.get('content-type') !== 'application/pdf') return error(415, 'PDF requis.')
  let size = 0
  const chunks = []
  for await (const chunk of req.body) {
    size += chunk.length
    if (size > limit) return error(413, 'Le PDF dépasse 5 Mo.')
    chunks.push(chunk)
  }
  const pdf = Buffer.concat(chunks)
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-')) || !pdf.subarray(-1024).includes('%%EOF')) {
    return error(422, 'PDF invalide ou incomplet.')
  }
  const temp = path.join(directory(), randomUUID() + '.tmp')
  try {
    await mkdir(directory(), { recursive: true })
    await writeFile(temp, pdf, { flag: 'wx', mode: 0o600 })
    await rename(temp, filename(type))
    return new Response(null, { status: 204, headers })
  } catch {
    await rm(temp, { force: true }).catch(() => {})
    return error(500, 'Écriture impossible. Vérifie les droits du volume CV.')
  }
}

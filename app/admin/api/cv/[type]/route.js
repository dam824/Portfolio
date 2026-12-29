import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { directory, filename } from '@/lib/documents'
import { requireAdmin } from '@/lib/admin'

const limit = 5 * 1024 * 1024
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
const error = (status, message) => new Response(message, { status, headers })

export async function PUT(req, { params }) {
  const denied = requireAdmin(req)
  if (denied) return denied
  const { type } = await params
  if (!['fullstack', 'wordpress'].includes(type)) return error(404, 'CV introuvable.')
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

import { readFile } from 'node:fs/promises'
import { cvPath } from '@/lib/documents'

const labels = new Map([['fullstack', 'FullStack'], ['wordpress', 'WordPress']])
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
const error = (status, message) => new Response(message, { status, headers })

export async function GET(req, { params }) {
  const { type } = await params
  if (!labels.has(type)) return error(404, 'CV introuvable.')
  let pdf
  try {
    pdf = await readFile(await cvPath(type))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    return error(404, 'CV non publié.')
  }
  return new Response(pdf, { headers: {
    ...headers,
    'Content-Type': 'application/pdf',
    'Content-Length': String(pdf.length),
    'Content-Disposition': 'inline; filename="CV_Damien_Dagory_' + labels.get(type) + '.pdf"',
    'X-Content-Type-Options': 'nosniff',
  } })
}

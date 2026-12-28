import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Pre-render the matching worker during the Docker build. No CDN or runtime dependency.
export const dynamic = 'force-static'

export async function GET() {
  const asset = path.resolve('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs')
  return new Response(await readFile(asset), {
    headers: { 'Content-Type': 'text/javascript', 'X-Content-Type-Options': 'nosniff' },
  })
}

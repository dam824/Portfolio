import { requireAdmin } from '@/lib/admin'
import { getWording, saveWording, validValues } from '@/lib/wording-storage.mjs'

const headers = { 'Cache-Control': 'private, no-store' }
const error = (status, message) => Response.json({ error: message }, { status, headers })

export async function GET(req) {
  const denied = requireAdmin(req)
  if (denied) return denied
  try {
    return Response.json(await getWording(), { headers })
  } catch {
    return error(500, 'Impossible de lire les textes du site. Vérifie le volume du serveur.')
  }
}

export async function PUT(req) {
  const denied = requireAdmin(req)
  if (denied) return denied
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json' || !req.body) {
    return error(415, 'Envoi JSON requis.')
  }
  let body
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req.body) {
      size += chunk.length
      if (size > 128 * 1024) return error(413, 'Les textes sont trop volumineux.')
      chunks.push(chunk)
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return error(400, 'Requête invalide.')
  }
  if (!validValues(body?.values) || typeof body.revision !== 'string' || Object.keys(body).length !== 2) {
    return error(422, 'Vérifie les champs et leur longueur.')
  }
  try {
    const saved = await saveWording(body.values, body.revision)
    if (!saved) return error(409, 'Une autre version a été publiée. Copie tes modifications puis recharge cette page.')
    return Response.json(saved, { headers })
  } catch {
    return error(500, 'Enregistrement impossible. Vérifie les droits du volume du serveur.')
  }
}

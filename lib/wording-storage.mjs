import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { defaults, fields, validField } from './wording.mjs'

const directory = () => process.env.CV_DIR || path.resolve('.cv-data')
const file = () => path.join(directory(), 'wording.json')

export function validValues(values) {
  return values && typeof values === 'object' && !Array.isArray(values)
    && Object.keys(values).length === fields.length
    && fields.every(field => validField(field, values[field.key]))
}

function snapshot(values) {
  return { values, revision: createHash('sha256').update(JSON.stringify(values)).digest('hex') }
}

export async function getWording() {
  let stored
  try {
    stored = await readFile(file(), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return snapshot(defaults)
    throw error
  }
  // Les nouveaux champs ajoutés lors d’une mise à jour gardent leur valeur initiale.
  const values = { ...defaults, ...JSON.parse(stored) }
  if (!validValues(values)) throw new Error('Données de publication invalides')
  return snapshot(values)
}

// Une seule instance sur le VPS. Sérialiser les enregistrements pour contrôler
// la révision même si deux onglets publient quasiment en même temps.
let queue = Promise.resolve()
export function saveWording(values, revision) {
  const update = queue.then(async () => {
    const current = await getWording()
    if (revision !== current.revision) return null
    const next = Object.fromEntries(fields.map(({ key }) => [key, values[key].trim()]))
    const temp = path.join(directory(), randomUUID() + '.tmp')
    await mkdir(directory(), { recursive: true })
    try {
      await writeFile(temp, JSON.stringify(next), { flag: 'wx', mode: 0o600 })
      await rename(temp, file())
    } finally {
      await rm(temp, { force: true }).catch(() => {})
    }
    return snapshot(next)
  })
  queue = update.catch(() => {})
  return update
}

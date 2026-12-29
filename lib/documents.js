import { access } from 'node:fs/promises'
import path from 'node:path'

export const directory = () => process.env.CV_DIR || path.resolve('.cv-data')
export const filename = type => path.join(directory(), type + '.pdf')

// The bundled Full Stack CV is served until the first publication in Documents.
export async function cvPath(type) {
  const file = filename(type)
  if (type === 'fullstack') {
    try { await access(file) }
    catch (error) {
      if (error.code !== 'ENOENT') throw error
      return path.resolve('public/CV/Damien.pdf')
    }
  }
  return file
}

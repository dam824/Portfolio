import AdminScreen from '../AdminScreen'
import { stat } from 'node:fs/promises'
import { cvPath } from '@/lib/documents'
import Documents from './Documents'

async function size(type) {
  try {
    return (await stat(await cvPath(type))).size
  } catch (error) {
    return error.code === 'ENOENT' ? 0 : null
  }
}

export default function DocumentsPage({ searchParams }) {
  return <AdminScreen searchParams={searchParams}>
    {async demo => {
      const sizes = demo ? { fullstack: -1, wordpress: 0 }
        : { fullstack: await size('fullstack'), wordpress: await size('wordpress') }
      return <Documents sizes={sizes} demo={demo}/>
    }}
  </AdminScreen>
}

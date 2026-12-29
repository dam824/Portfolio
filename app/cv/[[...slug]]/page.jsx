import { access } from 'node:fs/promises'
import { filename } from '@/lib/documents'
import { notFound } from 'next/navigation'
import { issueVisit } from '@/lib/analytics.mjs'
import Viewer from '../Viewer'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'CV de Damien Dagory',
  description: 'Consulter ou télécharger le CV de Damien Dagory.',
  robots: { index: false, follow: false },
  openGraph: { title: 'CV de Damien Dagory', description: 'Développeur web' },
}

export default async function CvPage({ params }) {
  const { slug = [] } = await params
  const type = slug[0] ?? 'fullstack'
  if (slug.length > 1 || !['wordpress', 'fullstack'].includes(type)) notFound()
  if (type === 'wordpress') {
    try {
      await access(filename(type))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      notFound()
    }
  }
  return <Viewer visit={issueVisit(type)} key={type} />
}

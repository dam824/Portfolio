import { connection } from 'next/server'
import HeaderSection from './components/HeaderSection'
import NavBar from './components/NavBar'
import AboutSection from './components/AboutSection'
import ProjectsSection from './components/ProjectsSection'
import EmailSection from './components/EmailSection'
import Footer from './components/Footer'
import { getWording } from '@/lib/wording-storage.mjs'
import { defaults } from '@/lib/wording.mjs'

export default async function Home() {
  await connection()
  const { values } = await getWording().catch(() => {
    console.error('Lecture de wording.json impossible, affichage des textes initiaux.')
    return { values: defaults }
  })
  return (
    <main className="flex min-h-screen flex-col bg-[#121212]">
      <NavBar />
      <div className="container mt-24 mx-auto px-12 py-4 [overflow-wrap:anywhere]">
        <HeaderSection texts={values} />
        <AboutSection texts={values} />
        <ProjectsSection texts={values} />
        <EmailSection texts={values} />
      </div>
      <Footer />
    </main>
  )
}

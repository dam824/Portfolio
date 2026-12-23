import Manager from './Manager'

export const metadata = { title: 'Gestion des CV', robots: { index: false, follow: false } }

export default function Page() {
  return <main className="min-h-screen bg-zinc-950 text-white px-5 py-16">
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-semibold text-purple-300">Damien Dagory / Portfolio</p>
      <h1 className="my-6 text-4xl font-bold">Gestion des CV</h1>
      <Manager />
    </div>
  </main>
}

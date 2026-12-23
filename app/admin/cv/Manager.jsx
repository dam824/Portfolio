'use client'

import { useEffect, useState } from 'react'

const button = 'rounded-xl bg-purple-600 hover:bg-purple-500 px-5 py-3 font-semibold disabled:opacity-50'
const menus = [['fullstack', 'Full Stack', '/cv'], ['wordpress', 'WordPress', '/cv/wordpress']]

async function request(type, password, file) {
  const headers = { Authorization: 'Bearer ' + encodeURIComponent(password) }
  if (file) headers['Content-Type'] = 'application/pdf'
  const response = await fetch('/api/cv/' + type, { method: file ? 'PUT' : 'POST', headers, body: file })
  if (!response.ok) throw new Error((await response.text()).slice(0, 150) || 'Envoi impossible.')
}

export default function Manager() {
  const [password, setPassword] = useState('')
  const [active, setActive] = useState(0)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function login(event) {
    event.preventDefault()
    const value = event.currentTarget.elements.password.value
    setBusy(true)
    try {
      await request('fullstack', value)
      setPassword(value)
      setMessage('')
    } catch (e) { setMessage(e.message) }
    finally { setBusy(false) }
  }

  if (!password) return <form onSubmit={login} className="max-w-sm space-y-4">
    <label className="block">Mot de passe administrateur
      <input className="mt-2 block w-full rounded-xl bg-zinc-900 p-3 border border-zinc-700" type="password" name="password" autoComplete="current-password" required />
    </label>
    <button disabled={busy} className={button}>Se connecter</button>
    <p role="alert">{message}</p>
  </form>

  return <>
    <nav className="flex flex-wrap gap-3 mb-5">
      {menus.map(([type, label], index) => <button key={type} disabled={busy} aria-pressed={active === index}
        onClick={() => setActive(index)} className={active === index ? button : 'rounded-xl bg-zinc-800 px-5 py-3'}>
        Upload CV {label}
      </button>)}
    </nav>
    <Upload key={active} menu={menus[active]} password={password} busy={busy} setBusy={setBusy} />
    <button className="mt-6 underline text-zinc-300" disabled={busy} onClick={() => setPassword('')}>Se déconnecter</button>
  </>
}

function Upload({ menu: [type, label, link], password, busy, setBusy }) {
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState('')
  const [published, setPublished] = useState(null)

  useEffect(() => {
    fetch(link, { method: 'HEAD', cache: 'no-store' }).then(r => setPublished(r.ok)).catch(() => setMessage('Vérification indisponible.'))
  }, [link])
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url) }, [file])

  async function publish(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('Envoi en cours…')
    try {
      await request(type, password, file.pdf)
      setPublished(true)
      setFile(null)
      setMessage('CV ' + label + ' publié.')
    } catch (e) { setMessage(e.message) }
    finally { setBusy(false) }
  }

  return <form onSubmit={publish} className="rounded-2xl bg-zinc-900 p-6 space-y-5">
    {published ? <div className="flex flex-wrap gap-4 justify-between">
      <a className="underline text-purple-300" href={link} target="_blank" rel="noopener noreferrer">Voir le CV {label} en ligne ↗</a>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(location.origin + link); setMessage('Lien copié.') }
        catch { setMessage(location.origin + link) }
      }}>Copier le lien</button>
    </div> : <p>{published === false ? 'Aucun CV publié.' : 'Vérification…'}</p>}
    <label className="block rounded-xl border border-dashed border-zinc-500 p-6 text-center cursor-pointer hover:border-purple-400"
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); select(e.dataTransfer.files[0]) }}>
      Dépose ton CV {label} ou <span className="underline">choisis un PDF</span> (5 Mo max.)
      <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
        onChange={e => { select(e.target.files[0]); e.target.value = '' }} />
    </label>
    {file && <>
      <a className="block break-all underline" href={file.url} target="_blank" rel="noopener noreferrer">{file.pdf.name} ↗</a>
      <iframe title="Aperçu du nouveau CV" className="w-full h-96 rounded-lg" src={file.url} />
    </>}
    <button className={button} disabled={!file || busy}>Publier le CV {label}</button>
    <p role="status">{message}</p>
  </form>

  function select(pdf) {
    if (!pdf || busy) return
    const ok = /\.pdf$/i.test(pdf.name) && pdf.size <= 5242880 && pdf.size > 0
    setMessage(ok ? '' : 'Choisis un PDF de 5 Mo maximum.')
    setFile(ok ? { pdf, url: URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' })) } : null)
  }
}

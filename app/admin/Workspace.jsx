'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import LocalLogin from './LocalLogin'
import { passwordFromInput } from './password.mjs'
import { ArrowRightStartOnRectangleIcon, ArrowUpRightIcon, Bars3Icon, ChartBarIcon,
  ChevronRightIcon, ComputerDesktopIcon, DocumentDuplicateIcon, EyeIcon, EyeSlashIcon,
  GlobeAltIcon, LockClosedIcon, XMarkIcon } from '@heroicons/react/24/outline'

const entries = [
  ['/admin', 'Stats', ChartBarIcon],
  ['/admin/documents', 'Documents', DocumentDuplicateIcon],
  ['/admin/site', 'Site', ComputerDesktopIcon],
]

function Brand() {
  return <div className="bo-brand">
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="currentColor" />
      <path d="M8 9h6a9 9 0 0 1 0 18H8zm4 4v10h2a5 5 0 0 0 0-10zm8-4a11 11 0 0 1 0 18 9 9 0 0 0 0-18" fill="white" fillRule="evenodd"/>
    </svg>
    <span>Dagory<span>.</span></span>
  </div>
}

export function Login({ expectedLength }) {
  const local = process.env.NODE_ENV === 'development'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shown, setShown] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (!local && location.protocol !== 'https:') {
      setError('Ouvre le site en HTTPS pour te connecter.')
      return
    }
    const input = event.currentTarget.elements.password
    const password = local ? passwordFromInput(input.value) : input.value
    if (local && (!password || password === 'CV_ADMIN_PASSWORD')) {
      setError('Il manque la valeur. Copie la ligne complète de .env.local, y compris le texte après le signe =.')
      input.select()
      return
    }
    setError('')
    setBusy(true)
    try {
      const result = await fetch('/admin/api/session', {
        method: 'POST', headers: { 'X-Admin': '1' }, body: password,
      })
      if (result.ok) return window.location.reload()
      if (local && result.status === 401) {
        setError(expectedLength && password.length !== expectedLength
          ? `La valeur collée contient ${password.length} caractères. Le serveur local en attend ${expectedLength}. Tu peux aussi utiliser le terminal ci-dessous.`
          : 'Mot de passe incorrect. Utilise le fichier .env.local de ce portfolio ou la connexion via le terminal.')
        input.select()
      } else {
        setError(await result.text())
      }
    } catch { setError('Connexion impossible. Réessaie dans un instant.') }
    setBusy(false)
  }
  return <main className="bo-login"><form method="post" onSubmit={submit} className="bo-panel">
    <Brand />
    <h1>Administration</h1>
    <p>Connecte-toi pour gérer ton portfolio.</p>
    <label htmlFor="password">Mot de passe</label>
    <div className="bo-password">
      <LockClosedIcon />
      <input id="password" name="password" type={shown ? 'text' : 'password'} required autoComplete="current-password"
        autoCapitalize="none" spellCheck={false} aria-describedby={local ? 'password-hint' : undefined}
        onChange={() => setError('')}
        onPaste={event => {
          if (!local) return
          const text = event.clipboardData.getData('text/plain')
          if (!text.includes('CV_ADMIN_PASSWORD')) return
          event.preventDefault()
          const line = text.split(/\r?\n/).find(row => /^\s*(?:export\s+)?CV_ADMIN_PASSWORD\s*=/.test(row))
          event.currentTarget.value = line || ''
          setError(line ? '' : 'Copie la ligne complète CV_ADMIN_PASSWORD=… de .env.local.')
        }}/>
      <button type="button" className="bo-icon" aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShown(!shown)}>{shown ? <EyeSlashIcon/> : <EyeIcon/>}</button>
    </div>
    {local && <p id="password-hint">En local, colle le mot de passe ou la ligne complète <code>CV_ADMIN_PASSWORD=…</code> de <code>.env.local</code>.</p>}
    {error && <p className="bo-error" role="alert">{error}</p>}
    <button className="bo-btn primary" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
    {local && <LocalLogin/>}
    <Link href="/">Retour au portfolio</Link>
  </form></main>
}

export function Workspace({ children, demo }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (demo) return
    let next = 0
    async function activity() {
      if (Date.now() < next || document.hidden) return
      next = Date.now() + 60000
      try {
        const response = await fetch('/admin/api/session', { method:'PATCH', headers:{ 'X-Admin':'1' } })
        if (response.status === 401) window.location.reload()
      } catch { /* Retry on the next interaction. */ }
    }
    const events = ['keydown', 'pointerdown', 'scroll']
    for (const name of events) document.addEventListener(name, activity, { passive:true })
    return () => { for (const name of events) document.removeEventListener(name, activity) }
  }, [demo])
  async function exit() {
    try {
      const result = await fetch('/admin/api/session', { method: 'DELETE', headers: { 'X-Admin': '1' } })
      if (result.ok) return window.location.replace('/admin')
    } catch { /* Keep the workspace visible if the server could not revoke the session. */ }
    setError(true)
  }
  const active = entries.find(([path]) => path === pathname) || entries[1]
  return <div className="bo-shell" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
    {open && <button className="bo-scrim" aria-label="Fermer le menu" onClick={() => setOpen(false)} />}
    <aside className={'bo-rail' + (open ? ' open' : '')}>
      <div className="bo-row"><Brand /><button className="bo-icon bo-toggle" aria-label="Fermer le menu" onClick={() => setOpen(false)}><XMarkIcon/></button></div>
      <div className="bo-caption">Espace de travail</div>
      <nav aria-label="Administration">
        {entries.map(([path, title, Icon]) => <Link key={path} href={demo ? path + '?demo=1' : path} prefetch={false} onNavigate={event => {
          if (path !== pathname && document.querySelector('[data-unsaved="true"]') &&
            !window.confirm('Quitter sans publier les modifications ?')) return event.preventDefault()
          setOpen(false)
        }}
          aria-current={active[0] === path ? 'page' : undefined}><Icon />{title}</Link>)}
      </nav>
      <div className="bo-session">
        <div className="bo-avatar"><Image src="/images/damien-dagory.png" alt="" width={64} height={64} /></div>
        <div>Damien Dagory<small>{demo ? 'Démonstration' : 'Administrateur'}</small></div>
        {!demo && <button className="bo-icon" onClick={exit} aria-label="Se déconnecter" title="Se déconnecter"><ArrowRightStartOnRectangleIcon /></button>}
      </div>
      {error && <p className="bo-error" role="alert">Déconnexion impossible. Réessaie.</p>}
    </aside>
    <div className="bo-work">
      <header className="bo-bar">
        <button className="bo-icon bo-toggle" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" aria-expanded={open}><Bars3Icon/></button>
        <div className="bo-crumb"><GlobeAltIcon/> Portfolio <ChevronRightIcon/> <b>{active[1]}</b></div>
        <a href="/" className="bo-btn" target="_blank" rel="noopener noreferrer">Voir le site <ArrowUpRightIcon/></a>
      </header>
      <main className="bo-main">
        {demo && <div className="bo-demo">
          <span>Démonstration locale · Données d’exemple, publication désactivée</span>
          <a href={pathname}>Accéder au back-office</a>
        </div>}
        {children}
      </main>
    </div>
  </div>
}

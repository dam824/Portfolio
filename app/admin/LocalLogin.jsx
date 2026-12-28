'use client'

import { useEffect, useState } from 'react'

async function request(action, session = {}) {
  const headers = { 'X-Admin': '1', 'X-Local-Action': action }
  if (session.id) {
    headers['X-Local-Id'] = session.id
    headers['X-Local-Claim'] = session.claim
  }
  return fetch('/admin/api/local', { method: 'POST', headers, redirect: 'error' })
}

export default function LocalLogin() {
  const [session, setSession] = useState(null)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const command = session && 'npm run admin:local -- ' + session.id

  async function start() {
    setCopied(false)
    setMessage('')
    try {
      const result = await request('start')
      if (result.status === 429) return setMessage('Réessaie dans une minute.')
      if (!result.ok) throw new Error()
      setSession(await result.json())
    } catch { setMessage('Ce raccourci nécessite le serveur local sur 127.0.0.1:3210.') }
  }

  useEffect(() => {
    if (!session) return
    let stopped = false
    let timer
    async function check() {
      try {
        const response = await request('claim', session)
        if (stopped) return
        if (response.status === 204) return window.location.reload()
        if (response.status === 202) {
          timer = setTimeout(check, 2000)
          return
        }
        setMessage('Demande expirée. Tu peux en créer une autre.')
      } catch {
        if (stopped) return
        setMessage('Le serveur local est indisponible.')
      }
      setSession(null)
    }
    timer = setTimeout(check, 2000)
    return () => { stopped = true; clearTimeout(timer) }
  }, [session])

  async function copy() {
    try { await navigator.clipboard.writeText(command); setCopied(true) }
    catch { setMessage('Sélectionne la commande et copie-la manuellement.') }
  }

  return <div className="bo-local">
    {session ? <>
      <p>Dans le terminal du projet Portfolio, exécute cette commande sous deux minutes.</p>
      <code>{command}</code>
      <div className="bo-row">
        <button type="button" className="bo-btn" onClick={copy}>{copied ? 'Copiée' : 'Copier la commande'}</button>
        <button type="button" onClick={() => setSession(null)}>Annuler</button>
      </div>
    </> : <button type="button" className="bo-btn" onClick={start}>Connexion via le terminal</button>}
    {message && <p role="status">{message}</p>}
    <a href="/admin?demo=1">Voir la démo sans connexion</a>
  </div>
}

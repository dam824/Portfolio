'use client'

import { useState } from 'react'
import { ArrowUpRightIcon } from '@heroicons/react/24/outline'
import styles from './portfolio.module.css'

export default function Contact() {
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')

  async function send(event) {
    event.preventDefault()
    const form = event.currentTarget
    setSending(true)
    setStatus('')
    try {
      const response = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
      if (response.ok) {
        form.reset()
        setStatus('Merci, votre message est bien envoyé.')
      } else {
        const data = await response.json().catch(() => ({}))
        setStatus(data.error || 'Envoi impossible. Vous pouvez me joindre par e-mail.')
      }
    } catch {
      setStatus('Connexion impossible. Réessayez ou écrivez-moi par e-mail.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={send} aria-label="Formulaire de contact">
      <label className="sr-only" aria-hidden="true">
        Ne pas remplir
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label>Votre e-mail<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Objet<input name="subject" maxLength={150} required /></label>
      <label>Message<textarea name="message" rows={3} maxLength={5000} required /></label>
      <button className={styles.button} type="submit" disabled={sending}>
        {sending ? 'Envoi en cours…' : 'Envoyer le message'} <ArrowUpRightIcon />
      </button>
      <p role="status">{status}</p>
    </form>
  )
}

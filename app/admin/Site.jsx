'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowUturnLeftIcon, CheckCircleIcon, EyeIcon, XMarkIcon,
} from '@heroicons/react/24/outline'
import { defaults, fields, projects, sections, validField } from '@/lib/wording.mjs'
import s from './Site.module.css'

const previews = {
  hero: dynamic(() => import('../components/HeaderSection')),
  about: dynamic(() => import('../components/AboutSection')),
  projects: dynamic(() => import('../components/ProjectsSection')),
  contact: dynamic(() => import('../components/EmailSection')),
}

async function request(options) {
  const response = await fetch('/admin/api/wording', { cache: 'no-store', ...options })
  const data = await response.json().catch(() => null)
  if (response.status === 401) throw new Error('Session expirée. Reconnecte-toi pour publier.')
  if (!response.ok || !data?.values) throw new Error(data?.error || 'Impossible de joindre le serveur.')
  return data
}

export default function Site({ demo }) {
  const [published, setPublished] = useState(demo ? { values: defaults } : null)
  const [draft, setDraft] = useState(demo ? defaults : null)
  const [section, setSection] = useState(sections[0])
  const [project, setProject] = useState(1)
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (demo) return
    const controller = new AbortController()
    request({ signal: controller.signal }).then(data => {
      setPublished(data)
      setDraft(data.values)
    }).catch(e => {
      if (!controller.signal.aborted) setError(e.message)
    })
    return () => controller.abort()
  }, [retry, demo])

  const changed = draft ? fields.filter(({ key }) => draft[key] !== published.values[key]) : []
  const dirty = changed.length > 0
  useEffect(() => {
    if (!dirty) return
    const handleClose = e => { e.preventDefault(); e.returnValue = true }
    window.addEventListener('beforeunload', handleClose)
    return () => window.removeEventListener('beforeunload', handleClose)
  }, [dirty])

  if (!draft) return <div className={s.card} role="status">
    {error || 'Chargement des textes…'}
    {error && <button className={s.secondary} onClick={() => { setError(''); setRetry(retry + 1) }}>Réessayer</button>}
  </div>

  function edit(key, value) {
    setDraft({ ...draft, [key]: value })
    setSaved(false)
    setError('')
  }

  async function publish(e) {
    e.preventDefault()
    if (demo || saving || !dirty || invalid) return
    setSaving(true)
    setError('')
    try {
      const data = await request({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Admin': '1' },
        body: JSON.stringify({ values: draft, revision: published.revision }),
      })
      setPublished(data)
      setDraft(data.values)
      setSaved(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const invalid = fields.find(f => !validField(f, draft[f.key]))
  const invalidSection = sections.find(item => item.fields.includes(invalid))
  const visible = section.fields.filter(field => !field.project || field.project === project)

  return (
    <div className={s.editor} data-unsaved={dirty}>
      <form className={s.card} onSubmit={publish}>
        <div className={s.tabs} aria-label="Sections du portfolio" role="group">
          {sections.map(item => (
            <button type="button" key={item.id} aria-pressed={section.id === item.id}
              onClick={() => setSection(item)}>
              {item.label}
              {item.fields.some(field => changed.includes(field)) && <span aria-label="Modifications en attente" />}
            </button>
          ))}
        </div>
        <fieldset className={s.fields} disabled={saving}>
          {section.id === 'projects' && (
            <label className={s.field}>
              Projet à modifier
              <select value={project} onChange={e => setProject(Number(e.target.value))}>
                {projects.map(([name], i) => <option key={name} value={i + 1}>{name}</option>)}
              </select>
            </label>
          )}
          {visible.map(field => {
            const { key, label, rows, list, max } = field
            const Input = rows ? 'textarea' : 'input'
            return (
              <div key={key} className={s.field} data-field={key}>
                <div className={s.caption}>
                  <label htmlFor={key}>{label}</label>
                  {changed.includes(field) && (
                    <button type="button" onClick={() => edit(key, published.values[key])}
                      aria-label={`Annuler la modification du champ ${label}`}>
                      <ArrowUturnLeftIcon /> Annuler
                    </button>
                  )}
                </div>
                <Input id={key} rows={rows} value={draft[key]} required maxLength={max}
                  aria-invalid={!validField(field, draft[key])}
                  onChange={e => edit(key, e.target.value)} />
                <div className={s.hint}>
                  {list && <span>Un élément par ligne</span>}
                  <span>{draft[key].length} / {max}</span>
                </div>
              </div>
            )
          })}
        </fieldset>
        <div className={s.footer}>
          <div className={s.status} role="status">
            {error ? <span className={s.error}>{error}</span>
              : invalid ? <span className={s.error}>Vérifie « {invalid.label} » dans {invalid.project ? projects[invalid.project - 1][0] : invalidSection.label}.</span>
              : demo ? <span>Aperçu uniquement</span>
              : dirty ? <span>{changed.length} {changed.length > 1 ? 'modifications à publier' : 'modification à publier'}</span>
              : <span className={s.ok}><CheckCircleIcon />{saved ? 'Modifications publiées' : 'Textes en ligne'}</span>}
          </div>
          <div className={s.actions}>
            <button type="button" className={s.secondary} disabled={!!invalid} onClick={() => setPreview(true)}>
              <EyeIcon /> Aperçu
            </button>
            <button type="submit" className={s.primary} disabled={demo || !dirty || saving || !!invalid}>
              {saving ? 'Publication…' : 'Publier les modifications'}
            </button>
          </div>
        </div>
      </form>
      {preview && <Preview section={section} texts={draft} close={() => setPreview(false)} />}
    </div>
  )
}

function Preview({ section, texts, close }) {
  const dialog = useRef(null)
  const Content = previews[section.id]
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  return (
    <dialog ref={dialog} onClose={close} className={s.dialog} aria-label={`Aperçu de la section ${section.label}`}>
      <div className={s.bar}>
        Aperçu · {section.label}
        <button type="button" className={s.secondary} onClick={() => dialog.current.close()}><XMarkIcon /> Fermer</button>
      </div>
      <div className="container mx-auto px-6 md:px-12 py-4 overflow-hidden [overflow-wrap:anywhere]"
        onClickCapture={e => { if (e.target.closest('a')) e.preventDefault() }}
        onSubmitCapture={e => { e.preventDefault(); e.stopPropagation() }}>
        <Content texts={texts} />
      </div>
    </dialog>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDownTrayIcon, ArrowUpRightIcon } from '@heroicons/react/24/outline'

function send(visit, opened, elapsed, downloaded) {
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return
  const body = JSON.stringify({ ...visit, opened, seconds: Math.min(1800, Math.floor(elapsed / 1000)), downloaded })
  fetch('/api/analytics', {
    method: 'POST', keepalive: true, credentials: 'omit',
    headers: { 'Content-Type': 'application/json' }, body,
  }).catch(() => {})
}

// Only count time with a rendered page in the foreground. All counters are cumulative.
function useVisit(visit, ready) {
  const downloaded = useRef(false)
  const elapsed = useRef(0)
  const opened = useRef(false)
  useEffect(() => {
    if (!ready) return
    let start = null
    function flush() {
      if (start === null) return
      const now = performance.now()
      elapsed.current += now - start
      start = now
      send(visit, true, elapsed.current, downloaded.current)
      if (elapsed.current >= 1800000) start = null
    }
    function hide() {
      flush()
      start = null
    }
    function visibility() {
      if (document.hidden) return hide()
      if (start !== null || elapsed.current >= 1800000) return
      opened.current = true
      start = performance.now()
      send(visit, true, elapsed.current, downloaded.current)
    }
    visibility()
    const pulse = setInterval(flush, 15000)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', visibility)
    return () => {
      clearInterval(pulse)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', visibility)
      hide()
    }
  }, [visit, ready])

  return () => {
    downloaded.current = true
    send(visit, opened.current, elapsed.current, true)
  }
}

async function renderPage(page, number) {
  const viewport = page.getViewport({ scale: 1 })
  const scale = Math.min(1800 / viewport.width, 2600 / viewport.height)
  const view = page.getViewport({ scale })
  const wrapper = document.createElement('section')
  wrapper.className = 'relative overflow-hidden bg-white shadow-sm ring-1 ring-slate-200'
  wrapper.setAttribute('aria-label', 'Page ' + number)
  const canvas = document.createElement('canvas')
  canvas.className = 'block w-full'
  canvas.width = Math.ceil(view.width)
  canvas.height = Math.ceil(view.height)
  canvas.setAttribute('aria-hidden', 'true')
  wrapper.append(canvas)
  await page.render({ canvas, viewport: view }).promise

  // Keep the text accessible and preserve the original mail/portfolio links.
  const text = await page.getTextContent().catch(() => ({ items: [] }))
  const transcript = document.createElement('p')
  transcript.className = 'sr-only'
  transcript.textContent = text.items.map(item => item.str).join(' ')
  wrapper.append(transcript)
  for (const { url, rect } of await page.getAnnotations().catch(() => [])) {
    if (!rect || !url || !/^(https?:|mailto:|tel:)/i.test(url)) continue
    const [x0, y0] = view.convertToViewportPoint(rect[0], rect[1])
    const [x1, y1] = view.convertToViewportPoint(rect[2], rect[3])
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.setAttribute('aria-label', url)
    link.className = 'absolute hover:bg-indigo-500/10 focus-visible:outline-indigo-600'
    link.style.left = Math.min(x0, x1) / view.width * 100 + '%'
    link.style.top = Math.min(y0, y1) / view.height * 100 + '%'
    link.style.width = Math.abs(x1 - x0) / view.width * 100 + '%'
    link.style.height = Math.abs(y1 - y0) / view.height * 100 + '%'
    wrapper.append(link)
  }
  return wrapper
}

export default function Viewer({ visit }) {
  const holder = useRef(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const download = useVisit(visit, ready)
  const source = '/api/cv/' + visit.type
  const role = visit.type === 'wordpress' ? 'WordPress' : 'Full Stack'

  useEffect(() => {
    let cancelled = false
    let task
    const container = holder.current
    async function render() {
      const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
      if (cancelled) return
      pdf.GlobalWorkerOptions.workerSrc = '/cv/pdf.worker.mjs?v=' + pdf.version
      task = pdf.getDocument({ url: source, useWasm: false })
      const doc = await task.promise
      if (doc.numPages > 12) throw new Error('Document trop long pour l’aperçu')
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const rendered = await renderPage(page, i)
        if (cancelled) return
        container.append(rendered)
        page.cleanup()
        if (i === 1) setReady(true)
      }
    }
    render().catch(error => {
      if (cancelled) return
      if (process.env.NODE_ENV === 'development') console.warn('Aperçu du CV indisponible', error)
      setFailed(true)
    })
    return () => {
      cancelled = true
      task?.destroy()
      container.replaceChildren()
    }
  }, [source])

  return <main className="min-h-screen bg-slate-100 text-slate-900">
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[920px] items-center gap-3 px-4 py-4 sm:px-7">
        <div className="hidden h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700 sm:flex" aria-hidden="true">DD</div>
        <div className="mr-auto">
          <h1 className="text-sm font-bold sm:text-base">Damien Dagory</h1>
          <p className="text-xs text-slate-600 sm:text-sm">Développeur {role}</p>
        </div>
        <a href={source} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le PDF dans un nouvel onglet"
           className="inline-flex items-center gap-1 py-2 text-sm font-medium text-slate-600 hover:text-indigo-700">
          <span className="hidden sm:inline">Ouvrir le PDF</span><ArrowUpRightIcon className="h-5 w-5" />
        </a>
        <a href={source} download onClick={download}
           className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 sm:px-4 sm:text-sm">
          <ArrowDownTrayIcon className="h-4 w-4" />Télécharger
        </a>
      </div>
    </header>
    <div className="mx-auto max-w-[920px] px-2 py-4 sm:px-7 sm:py-7">
      <div ref={holder} className="space-y-5" />
      {failed ? <p role="alert" className="py-16 text-center">
        Aperçu indisponible. <a className="font-semibold text-indigo-700 underline" href={source}>Ouvrir le PDF</a>
      </p> : !ready && <p role="status" className="py-16 text-center text-sm text-slate-600">Ouverture du CV…</p>}
      <noscript><a className="underline" href={source}>Consulter le PDF directement</a></noscript>
      <p className="mt-6 text-center text-xs leading-5 text-slate-500">
        Les ouvertures, le temps d’affichage et les clics sur « Télécharger » sont mesurés sans cookie pendant 180 jours.
      </p>
    </div>
  </main>
}

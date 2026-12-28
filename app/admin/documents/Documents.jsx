'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpTrayIcon, CheckIcon, ClipboardDocumentIcon, CodeBracketIcon, EyeIcon, GlobeAltIcon, XMarkIcon } from '@heroicons/react/24/outline'
import './documents.css'

const documents = [
  { type:'fullstack', title:'Full Stack', link:'/cv', Icon:CodeBracketIcon },
  { type:'wordpress', title:'WordPress', link:'/cv/wordpress', Icon:GlobeAltIcon },
]
const kb = size => Math.ceil(size / 1024).toLocaleString('fr-FR') + ' Ko'

function Preview({ pdf, onReady }) {
  const box = useRef(null)
  useEffect(() => {
    const element = box.current
    let cancelled = false
    let task
    async function render() {
      const library = await import('pdfjs-dist/legacy/build/pdf.mjs')
      library.GlobalWorkerOptions.workerSrc = '/cv/pdf.worker.mjs?v=' + library.version
      const data = await pdf.arrayBuffer()
      if (cancelled) return
      task = library.getDocument({data, useWasm:false})
      const doc = await task.promise
      if (doc.numPages > 12) return onReady('Le document dépasse 12 pages.')
      for (let i=1;i<=doc.numPages;i++) {
        const page = await doc.getPage(i)
        if (cancelled) return
        const base = page.getViewport({scale:1})
        const viewport = page.getViewport({scale:Math.min(1100/base.width,1500/base.height)})
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        canvas.setAttribute('aria-label','Page ' + i)
        await page.render({canvas,viewport}).promise
        if (cancelled) return
        element.append(canvas)
        page.cleanup()
      }
      onReady('ok')
    }
    render().catch(() => { if (!cancelled) onReady('PDF illisible ou protégé par mot de passe.') })
    return () => { cancelled=true; task?.destroy(); element.replaceChildren() }
  },[pdf,onReady])
  return <div ref={box} className="bo-pages"/>
}

function DocumentCard({ type, title, link, Icon, initialSize, demo }) {
  const api = '/api/cv/' + type
  const [size,setSize] = useState(initialSize)
  const [note,setNote] = useState('')
  const [file,setFile] = useState(null)
  const [ready,setReady] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [drag,setDrag] = useState(false)
  const dialog = useRef(null)
  const input = useRef(null)

  function select(pdf) {
    setDrag(false)
    if (!pdf || busy) return
    if (!/\.pdf$/i.test(pdf.name) || pdf.size > 5242880 || pdf.size === 0) return setNote('Choisis un fichier PDF de 5 Mo maximum.')
    setNote('')
    setError('')
    setReady('')
    setFile(pdf)
    dialog.current.showModal()
  }
  async function publish() {
    if (demo) return
    setBusy(true)
    try {
      const response = await fetch('/admin/api/cv/' + type,{method:'PUT',body:file,headers:{'Content-Type':'application/pdf','X-Admin':'1'}})
      if (!response.ok) return setError((await response.text()).slice(0,160) || 'Envoi impossible.')
      setSize(file.size)
      setNote('CV publié. Le lien est prêt à partager.')
      dialog.current.close()
    } catch { setError('Envoi interrompu. Vérifie ta connexion.') }
    finally { setBusy(false) }
  }
  async function copy() {
    const href = window.location.origin + link
    try { await navigator.clipboard.writeText(href); setNote('Lien copié.') }
    catch { setNote('Lien à copier : ' + href) }
  }
  return <article className={'bo-panel bo-doc ' + type}>
    <div className="bo-between">
      <div className="bo-docname"><span><Icon/></span><h2>CV {title}</h2></div>
      <span className={size ? 'bo-state published' : 'bo-state'}>{size === null ? 'Indisponible' : size ? 'En ligne' : 'Non publié'}</span>
    </div>
    <div className="bo-docpath"><span>{link}</span>{size>0 && <span>PDF · {kb(size)}</span>}</div>
    <div className="bo-share">
      <button className="bo-btn primary" disabled={!size} onClick={copy}>{note === 'Lien copié.' ? <CheckIcon/> : <ClipboardDocumentIcon/>}Copier le lien</button>
      {size ? <a className="bo-btn" target="_blank" rel="noopener noreferrer" href={api}><EyeIcon/>Voir le PDF</a> : <button className="bo-btn" disabled><EyeIcon/>Voir le PDF</button>}
    </div>
    <input type="file" accept=".pdf,application/pdf" hidden ref={input} onChange={event => {
      select(event.target.files[0]); event.target.value=''
    }}/>
    <button className={'bo-drop'+ (drag?' dragging':'')} onClick={() => input.current.click()}
      onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
      onDrop={e => {e.preventDefault(); select(e.dataTransfer.files[0])}}>
      <ArrowUpTrayIcon/>
      <b>{size ? 'Remplacer le CV' : 'Importer un CV'}</b>
      <span>Dépose ton PDF ici ou <u>choisis un fichier</u></span>
      <small>5 Mo et 12 pages maximum</small>
    </button>
    <p role="status">{note}</p>
    <dialog className="bo-preview bo-panel" aria-label={'Publication du CV '+title} ref={dialog}
      onCancel={e => { if(busy) e.preventDefault() }} onClose={() => setFile(null)}>
      <div className="bo-between"><div><h2>CV {title}</h2><p>{file?.name}</p></div>
        <button disabled={busy} className="bo-icon" onClick={() => dialog.current.close()} aria-label="Fermer"><XMarkIcon/></button>
      </div>
      {file && <Preview pdf={file} onReady={setReady}/>}
      <div className="bo-between"><p role="alert">{error || (!ready ? 'Vérification du PDF…' : ready !== 'ok' ? ready :
        demo ? 'Aperçu local. Ce PDF ne sera pas envoyé.' : size ? 'Le nouveau PDF remplacera le CV public sur ' + link : 'Ce PDF sera public sur ' + link)}</p>
        <button className="bo-btn primary" disabled={demo || busy || ready !== 'ok'} onClick={publish}>{busy ? 'Envoi…' : 'Publier le CV '+title}</button>
      </div>
    </dialog>
  </article>
}

export default function Documents({ sizes, demo }) {
  return <>
    <div className="bo-title"><div><h1>Documents</h1><p>Publie tes CV et partage le lien adapté à chaque candidature.</p></div></div>
    <div className="bo-docs">{documents.map(doc => <DocumentCard demo={demo} key={doc.type} {...doc} initialSize={sizes[doc.type]}/>)}</div>
    <p className="bo-doc-note">Les liens partagés restent les mêmes après chaque mise à jour. Le bouton « Voir le PDF » ouvre un aperçu sans compter de consultation.</p>
  </>
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDownTrayIcon, ArrowPathIcon, ArrowTrendingDownIcon, ArrowTrendingUpIcon,
  CalendarDaysIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon,
  DocumentTextIcon, EyeIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import './stats.css'

const documents = { fullstack: 'Full Stack', wordpress: 'WordPress' }
const kinds = Object.keys(documents)
const format = (iso, options) => new Date(iso).toLocaleString('fr-FR', { timeZone:'Europe/Paris', ...options })
const day = iso => format(iso, {day:'numeric', month:'short'})
const count = n => n.toLocaleString('fr-FR')
const time = s => s < 60 ? s + ' s' : Math.floor(s/60) + ' min ' + String(s%60).padStart(2, '0') + ' s'

function exampleReport(rows, days, type) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone:'Europe/Paris' })
  const date = delta => new Date(Date.parse(today) - delta * 86400000).toISOString().slice(0,10)
  const totals = list => ({
    opens: list.length, downloads: list.filter(r => r.downloaded).length,
    avgSeconds: list.length ? Math.round(list.reduce((acc,r) => acc + r.seconds,0) / list.length) : 0,
  })
  const all = rows.filter(r => r.openedAt >= date(days-1))
  const matches = r => type === 'all' || type === r.type
  const recent = all.filter(matches)
  const daily = Array.from({length:days}, (_,i) => {
    const key = date(days-i-1)
    const list = recent.filter(r => r.openedAt.startsWith(key))
    return { date:key, ...totals(list), ...Object.fromEntries(kinds.map(k => [k, list.filter(r => r.type === k).length])) }
  })
  return { current:totals(recent), previous:totals(rows.filter(r => matches(r) && r.openedAt < date(days-1) && r.openedAt >= date(2*days-1))),
    daily, byType:Object.fromEntries(kinds.map(k => [k,totals(all.filter(r => r.type === k))])), recent:recent.slice(0,30), type, days }
}

function Filter({ icon:Icon, label, value, options, onChange }) {
  return <label className="bo-select"><Icon/>{options[value]}<ChevronDownIcon/>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      {Object.entries(options).map(([v,text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  </label>
}

// A cubic segment stays within its two data points, including on zero days.
function curve(values, peak, width, height) {
  const dx = width / (values.length-1)
  const y = value => height - value * height / peak
  return values.map((value,i) => {
    if (!i) return 'M0 ' + y(value)
    const x = i * dx
    return 'C' + (x-dx*.55) + ' ' + y(values[i-1]) + ' ' + (x-dx*.45) + ' ' + y(value) + ' ' + x + ' ' + y(value)
  }).join(' ')
}

function Line({ values, peak, id, small }) {
  const w = small ? 110 : 600
  const h = small ? 36 : 200
  const d = curve(values, peak, w, h)
  return <svg className={'bo-line ' + id} viewBox={'0 0 '+ w +' '+ h} preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <stop stopColor="currentColor" stopOpacity={small ? .22 : .14}/><stop offset="1" stopColor="currentColor" stopOpacity=".005"/>
    </linearGradient></defs>
    <path d={d + ' L'+ w +' '+ h +' H0 Z'} fill={'url(#'+id+')'}/>
    <path d={d} fill="none" stroke="currentColor" strokeWidth={small ? 1.8 : 2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
  </svg>
}

function Metric({ report, field, title, icon:Icon }) {
  const n = report.current[field], prev = report.previous[field]
  const change = prev ? Math.round((n - prev) / prev * 100) : null
  const values = report.daily.slice(-14).map(r => r[field])
  const down = change < 0
  return <article className={'bo-panel bo-metric ' + field}>
    <h2><span><Icon/></span>{title}</h2>
    <div className="bo-number">{field === 'avgSeconds' ? (report.current.opens ? time(n) : '—') : count(n)}</div>
    <div className="bo-comparison">
      {change !== null ? <><b className={down ? 'negative' : ''}>
        {change !== 0 && (down ? <ArrowTrendingDownIcon/> : <ArrowTrendingUpIcon/>)}{change > 0 && '+'}{change} %</b> sur {report.days} j</> : 'Sans comparaison'}
    </div>
    <div className="bo-spark"><Line small values={values} peak={Math.max(1,...values)} id={field}/></div>
  </article>
}

function History({ report }) {
  const { daily, type } = report
  const [index, setIndex] = useState(null)
  const lines = type === 'all' ? kinds : [type]
  const max = Math.max(...daily.flatMap(r => lines.map(k => r[k])))
  const step = Math.max(1, Math.ceil(max/4))
  const peak = step * 4
  const idx = index === null ? null : Math.min(index,daily.length-1)
  const row = daily[idx]
  const x = idx/(daily.length-1)*100
  return <section className="bo-panel bo-history">
    <div className="bo-between"><h2>Évolution des ouvertures</h2>
      <div className="bo-legend">{lines.map(k => <span key={k}><i className={k}/>{documents[k]}</span>)}</div>
    </div>
    <div className="bo-plot" role="group" aria-label="Ouvertures par jour, utiliser les flèches pour naviguer" tabIndex={0}
      onFocus={() => setIndex(daily.length-1)} onBlur={() => setIndex(null)}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') setIndex(Math.max(0, (idx ?? daily.length)-1))
        if (e.key === 'ArrowRight') setIndex(Math.min(daily.length-1, (idx ?? -1)+1))
        if (e.key === 'Escape') setIndex(null)
      }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') setIndex(null) }}
      onPointerMove={e => {
        const rect = e.currentTarget.getBoundingClientRect()
        setIndex(Math.round(Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width))*(daily.length-1)))
      }}>
      {[4,3,2,1,0].map(tick => <div key={tick} className="bo-gridline" style={{bottom:tick*25+'%'}}><span>{tick*step}</span></div>)}
      {lines.map(k => <Line key={k} values={daily.map(r => r[k])} id={k} peak={peak}/>)}
      {!max && <div className="bo-empty">Aucune ouverture sur cette période</div>}
      {Array.from({ length:7 }, (_,i) => <span className="bo-date" key={i} style={{left:i*100/6+'%'}}>{day(daily[Math.round(i*(daily.length-1)/6)].date)}</span>)}
      {row && max > 0 && <div className="bo-cursor" style={{left:x+'%'}}>
        {lines.map(k => <i className={k} key={k} style={{bottom:row[k]/peak*100+'%'}}/>)}
        <div className={'bo-tip' + (x > 53 ? ' left' : '')} aria-live="polite">
          <b>{day(row.date)}</b>{lines.map(k => <span key={k}>{documents[k]}<strong>{row[k]}</strong></span>)}
        </div>
      </div>}
    </div>
  </section>
}

function Breakdown({ report }) {
  const { byType } = report
  const total = byType.fullstack.opens + byType.wordpress.opens
  const share = total ? Math.round(100 * byType.fullstack.opens / total) : 0
  return <section className="bo-panel bo-breakdown">
    <h2>Ouvertures par CV</h2>
    <div className="bo-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" stroke={total ? 'var(--mint)' : 'var(--line)'}/>
        {total > 0 && <circle cx="60" cy="60" r="52" stroke="var(--violet)" pathLength="100" strokeDasharray={100 * byType.fullstack.opens / total + ' 100'} />}
      </svg>
      <strong>{count(total)}</strong><span>Ouvertures</span>
    </div>
    <div>{kinds.map(k => <div key={k} className="bo-rank">
      <i className={k}/>{documents[k]}<b>{count(byType[k].opens)}</b><span>{total ? (k === 'fullstack' ? share : 100-share) + ' %' : '—'}</span>
    </div>)}</div>
  </section>
}

function Activity({ rows }) {
  const [page,setPage] = useState(0)
  const start = Math.min(page*5, Math.max(0, Math.floor((rows.length-1)/5)*5))
  return <section className="bo-panel bo-activity">
    <div className="bo-between"><h2>Dernières consultations</h2>
      {rows.length > 5 && <div>{start+1}–{Math.min(rows.length,start+5)} sur {rows.length}
        <button className="bo-icon" disabled={!start} aria-label="Page précédente" onClick={() => setPage(start/5-1)}><ChevronLeftIcon/></button>
        <button className="bo-icon" disabled={start+5>=rows.length} aria-label="Page suivante" onClick={() => setPage(start/5+1)}><ChevronRightIcon/></button>
      </div>}
    </div>
    {!rows.length ? <p>Les prochaines ouvertures apparaîtront ici.</p> :
      <table><thead><tr><th>Document</th><th>Ouverture</th><th>Temps visible</th><th>Téléchargement</th></tr></thead>
        <tbody>{rows.slice(start,start+5).map((r,i) => <tr key={r.openedAt+i}>
          <td><span className={'bo-file '+r.type}><DocumentTextIcon/></span>CV {documents[r.type]}</td>
          <td>{format(r.openedAt,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
          <td>{time(r.seconds)}</td>
          <td>{r.downloaded ? <span className="bo-badge">Demandé</span> : '—'}</td>
        </tr>)}</tbody></table>}
  </section>
}

export default function Stats({ demo }) {
  const [days,setDays] = useState(30)
  const [type,setType] = useState('all')
  const [report,setReport] = useState(null)
  const [refresh,setRefresh] = useState(0)
  const [error,setError] = useState('')
  const help = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      if (demo) return exampleReport(demo, days, type)
      const res = await fetch('/admin/api/analytics?days='+days+'&type='+type, { signal: controller.signal, cache:'no-store' })
      if (res.status === 401) return window.location.reload()
      if (!res.ok) throw new Error()
      return res.json()
    }
    function update() {
      if (document.hidden) return
      load().then(data => {
        if (!controller.signal.aborted) { setReport(data); setError('') }
      }).catch(() => { if (!controller.signal.aborted) setError('Statistiques indisponibles. Réessaie dans un instant.') })
    }
    update()
    const timer = setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  },[days,type,refresh,demo])
  return <>
    <div className="bo-title">
      <div><h1>Statistiques</h1><p>Suivi des consultations de tes CV
        <button className="bo-icon" onClick={() => help.current.showModal()} aria-label="Comprendre les mesures"><InformationCircleIcon/></button>
      </p></div>
      <div className="bo-tools">
        <Filter icon={DocumentTextIcon} label="Document" value={type} onChange={setType} options={{all:'Tous les CV', ...documents}}/>
        <Filter icon={CalendarDaysIcon} label="Période" value={days} onChange={d => setDays(+d)} options={{7:'7 derniers jours',30:'30 derniers jours',90:'90 derniers jours'}}/>
        <button className="bo-btn bo-refresh" title="Actualiser" aria-label="Actualiser" onClick={() => setRefresh(refresh+1)}><ArrowPathIcon key={refresh}/></button>
      </div>
    </div>
    {error && <p className="bo-error" role="alert">{error}</p>}
    {report ? <div className="bo-stats">
      <div className="bo-metrics">
        <Metric report={report} field="opens" title="Ouvertures" icon={EyeIcon}/>
        <Metric report={report} field="avgSeconds" title="Temps moyen" icon={ClockIcon}/>
        <Metric report={report} field="downloads" title="Téléchargements" icon={ArrowDownTrayIcon}/>
      </div>
      <div className="bo-charts">
        <History report={report}/>
        {report.type === 'all' ? <Breakdown report={report}/> :
          <section className="bo-panel bo-summary">
            <h2>CV {documents[report.type]}</h2>
            <p>Ouvertures sur la période</p><strong>{count(report.current.opens)}</strong>
            <p>Temps visible cumulé</p><strong>{time(report.daily.reduce((sum,r) => sum + (r.seconds ?? r.avgSeconds*r.opens),0))}</strong>
            <button className="bo-btn" onClick={() => setType('all')}>Comparer les CV</button>
          </section>}
      </div>
      <Activity rows={report.recent} key={report.type + report.days}/>
    </div> : !error && <p role="status">Chargement des statistiques…</p>}
    <dialog ref={help} className="bo-panel bo-help">
      <div className="bo-between"><h2>Comprendre les mesures</h2><button className="bo-icon" aria-label="Fermer" onClick={() => help.current.close()}><XMarkIcon/></button></div>
      <p><b>Ouvertures.</b> Une visite est comptée quand le CV est affiché dans un onglet visible. Un rechargement peut en créer une autre. Les visiteurs ne sont pas identifiés.</p>
      <p><b>Temps moyen.</b> Le compteur se met en pause lorsque l’onglet est masqué et s’arrête à 30 minutes. Il donne une estimation de la durée de consultation, sans pouvoir confirmer la lecture.</p>
      <p><b>Téléchargements.</b> Un clic sur Télécharger est compté au plus une fois par visite. Les PDF directs et les lectures hors ligne ne sont pas suivis.</p>
      <p>Les variations comparent la période sélectionnée à la précédente. Les heures sont celles de Paris. Les signaux de confidentialité DNT et GPC peuvent réduire les comptages.</p>
    </dialog>
  </>
}

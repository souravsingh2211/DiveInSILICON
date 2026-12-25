import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { COURSES } from '../courses.data'
import { AREAS, GLOSSARY } from '../practice/glossary.data'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'
import './Tools.css'

export default function Glossary() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [area, setArea] = useState('')
  const q = params.get('q') || ''
  const s = q.trim().toLowerCase()
  // Words that match by name come before words that only mention it
  const list = GLOSSARY.filter(([t, a, d]) => (!area || a === area) && `${t} ${d}`.toLowerCase().includes(s))
    .sort((a, b) => (s ? b[0].toLowerCase().includes(s) - a[0].toLowerCase().includes(s) : 0))
  return (
    <div className="cr">
      <TopNav active="/practice" />
      <main className="dt gl-page">
        <button type="button" className="dt-back" onClick={() => nav('/practice')}>&larr; Practice</button>
        <h1>Glossary</h1>
        <p className="in-lead">{GLOSSARY.length} words from chip design, each explained in a sentence or two.</p>
        <div className="gl-bar">
          <label className="cr-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input type="search" placeholder="Search, for example slack" aria-label="Search the glossary" value={q} onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
          </label>
          <span className="cr-found" role="status">{list.length} {list.length === 1 ? 'word' : 'words'}</span>
          <div className="cr-chips" role="group" aria-label="Area">{['', ...AREAS].map(a => <button key={a} type="button" aria-pressed={area === a} className={'cr-chip' + (area === a ? ' cr-on' : '')} onClick={() => setArea(a)}>{a || 'All areas'}</button>)}</div>
        </div>
        {list.length ? <dl className="gl-list">{list.map(([t, a, d, course]) => {
          const c = COURSES.find(x => x.id === course)
          return <div key={t}><dt><b>{t}</b><span>{a}</span></dt><dd>{d}{c && <><br /><Link to={`/courses/${c.id}`}>Learn it in {c.title}</Link></>}</dd></div>
        })}</dl> : <p className="cr-empty">No word matches “{q}”. Try a shorter search or all areas.</p>}
      </main>
    </div>
  )
}

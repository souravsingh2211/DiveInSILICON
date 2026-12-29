import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { CATALOG, INTERVIEW_COMPANIES } from '../catalog.data'
import { STEPS } from '../details.data'
import TopNav from '../TopNav'
import PromoBanner from '../components/PromoBanner'
import CourseThumbnail from '../components/CourseThumbnail'
import './Courses.css'   // shares the Courses page look
import './Catalog.css'

const INTERVIEW_THUMBNAILS = {
  'i-cmos': 'cmos-basics',
  'i-digital': 'digital-for-vlsi',
  'i-rtl': 'verilog-zero',
  'i-sta': 'sta',
  'i-dv': 'sv-verification',
  'i-pd': 'pd-flow',
  'i-code': 'rtl-practice',
  'i-puzzles': 'digital-for-vlsi',
  'i-mock-rtl': 'advanced-rtl',
  'i-mock-dv': 'uvm',
  'i-mock-fund': 'cmos-basics',
}
const WIDE_COMPANY_LOGOS = new Set(['synopsys', 'cadence', 'ti'])

/** One page component for 'interview', 'projects' and 'internships'. */
export default function Catalog({ kind }) {
  const cfg = CATALOG[kind]
  const nav = useNavigate()
  const { user } = useAuth()
  const { pct } = useProgress()
  const [tag, setTag] = useState('All')
  const [company, setCompany] = useState('All companies')
  const [q, setQ] = useState('')
  const selectedCompany = INTERVIEW_COMPANIES.find(c => c.name === company)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return cfg.items.filter(c =>
      (tag === 'All' || c.tag === tag) &&
      (kind !== 'interview' || company === 'All companies' || c.companies.includes(company)) &&
      (c.title + ' ' + c.blurb + ' ' + c.skills.join(' ') + ' ' + (c.companies || []).join(' ')).toLowerCase().includes(s),
    )
  }, [cfg, tag, company, q, kind])

  const open = c => nav(`/${kind}/${c.id}`)
  const spot = e => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', e.clientX - r.left + 'px')
    e.currentTarget.style.setProperty('--my', e.clientY - r.top + 'px')
  }

  return (
    <div className="cr">
      <TopNav active={'/' + kind} />

      <header className="cr-head">
        <h1>{cfg.title}</h1>
        <p>{cfg.sub}</p>
      </header>

      {kind === 'interview' && (
        <section className="iv-company-panel" aria-labelledby="iv-company-title">
          <div className="iv-company-copy">
            <span className="iv-company-kicker">COMPANY-WISE PRACTICE</span>
            <h2 id="iv-company-title">Who are you preparing for?</h2>
            <p>Choose a target company to see the VLSI question banks and practice rounds linked to its common role topics.</p>
            <div className="iv-company-options" aria-label="Filter interview practice by company">
              <button type="button" aria-label="All companies" aria-pressed={company === 'All companies'} className={company === 'All companies' ? 'iv-company-on' : ''} onClick={() => setCompany('All companies')}><span className="iv-company-mark" aria-hidden="true">ALL</span><span className="iv-company-name">All companies</span></button>
              {INTERVIEW_COMPANIES.map(c => (
                <button key={c.id} type="button" aria-label={c.name} aria-pressed={company === c.name} className={company === c.name ? 'iv-company-on' : ''} onClick={() => setCompany(c.name)}>
                  <span className={`iv-company-mark iv-company-logo${WIDE_COMPANY_LOGOS.has(c.id) ? ' iv-company-logo-wide' : ''}`} aria-hidden="true">
                    <img src={`/company-logos/${c.id}.svg`} alt="" width="32" height="32" decoding="async" />
                  </span>
                  <span className="iv-company-name">{c.name}</span>
                </button>
              ))}
            </div>
            <div className="iv-focus-line" aria-live="polite">
              <b>{selectedCompany ? `${selectedCompany.name} · suggested focus` : '11 company tracks'}</b>
              <div>{(selectedCompany ? selectedCompany.focus : ['CMOS', 'RTL', 'Verification', 'STA']).map(x => <span key={x}>{x}</span>)}</div>
            </div>
            <p className="iv-company-note">Practice topics are study suggestions, not official company interview questions.</p>
          </div>
          <div className="iv-chip-art" aria-hidden="true">
            <div className="iv-chip-layer iv-chip-bottom" />
            <div className="iv-chip-layer iv-chip-middle" />
            <div className="iv-chip-board">
              <i className="iv-chip-trace iv-trace-a" />
              <i className="iv-chip-trace iv-trace-b" />
              <i className="iv-chip-trace iv-trace-c" />
              <i className="iv-chip-node iv-node-a" />
              <i className="iv-chip-node iv-node-b" />
              <i className="iv-chip-node iv-node-c" />
              <div className="iv-chip-core"><b>VLSI</b><span>PREP</span></div>
            </div>
          </div>
        </section>
      )}

      {kind === 'interview' && (
        <div className="pb-page"><PromoBanner label="Ways to practise" slides={[
          { id: 'cards', kicker: 'Quick revision', title: 'Got five minutes? Flip some cards.', text: 'Every question bank as flashcards. The ones you miss come back.', cta: 'Start flashcards', to: '/flashcards', tone: 'teal', icon: 'M7 7h13v13H7zM4 16V4h12' },
          { id: 'quiz', kicker: 'Mock test', title: 'Ten questions, ten minutes.', text: 'Practise the screening round, with a reason for every answer.', cta: 'Take a test', to: '/quiz', tone: 'blue', icon: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4l3 2' },
          { id: 'rtl', kicker: 'RTL coding', title: 'Write Verilog until it passes.', text: 'Design problems with hints, model solutions and automatic checking.', cta: 'Open practice', to: '/practice', tone: 'plum', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5' },
        ]} /></div>
      )}
      {kind === 'internships' && (
        <div className="pb-page"><PromoBanner label="Before you apply" slides={[
          { id: 'resume', kicker: 'Resume builder', title: 'One page that shows what you built.', text: 'Fill it in, follow the checklist and save it as a PDF. It stays in your browser.', cta: 'Build my resume', to: '/resume', tone: 'blue', icon: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4' },
          { id: 'plan', kicker: 'Study planner', title: 'Know what to do every week.', text: 'Choose a role and your free hours, and get a plan with dates.', cta: 'Make a plan', to: '/planner', tone: 'teal', icon: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' },
        ]} /></div>
      )}

      <div className="cr-bar">
        <label className="cr-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" placeholder={cfg.search} aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
        </label>
        <div className="cr-chips" role="tablist">
          {cfg.filters.map(f => (
            <button key={f} type="button" role="tab" aria-selected={tag === f} className={'cr-chip' + (tag === f ? ' cr-on' : '')} onClick={() => setTag(f)}>{f}</button>
          ))}
        </div>
        <span className="cr-found">{list.length} {list.length === 1 ? 'result' : 'results'}</span>
      </div>

      <main className="cr-grid">
        {list.map((c, i) => {
          const p = user ? pct(itemKey(kind, c.id), (STEPS[c.id] || []).length) : 0
          const thumbnail = kind === 'interview' ? INTERVIEW_THUMBNAILS[c.id] : null
          const relatedCompanies = selectedCompany ? [selectedCompany.name] : (c.companies || []).slice(0, 3)
          return (
          <article className="cr-card cr-click" data-tilt key={c.id} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }} onPointerMove={spot} onClick={() => open(c)}>
            {thumbnail && <CourseThumbnail topic={thumbnail} label={c.title} className="iv-interview-thumb" />}
            <div className="cr-top">
              <div className="cr-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={cfg.icon} /></svg></div>
              <span className="cr-tag">{c.tag}</span>
            </div>
            <h3>{c.title}</h3>
            <p>{c.blurb}</p>
            <div className="cr-skills">{c.skills.map(k => <span key={k}>{k}</span>)}</div>
            {kind === 'interview' && c.companies?.length > 0 && (
              <div className="iv-related-companies" aria-label="Related company tracks">
                <small>{selectedCompany ? 'Selected company' : 'Company tracks'}</small>
                {relatedCompanies.map(name => <span key={name}>{name}</span>)}
                {!selectedCompany && c.companies.length > relatedCompanies.length && <span>+{c.companies.length - relatedCompanies.length}</span>}
              </div>
            )}
            <div className="cr-meta">{c.meta.map(m => <span key={m}>{m}</span>)}</div>
            {p > 0 && <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>}
            <div className={'cr-foot' + (p > 0 ? '' : ' cr-end')}>
              {p > 0 && <span className="cr-pct">{p === 100 ? 'Completed' : `${p}% done`}</span>}
              <button type="button" className="cr-go" onClick={e => { e.stopPropagation(); open(c) }}>{p > 0 && p < 100 ? 'Continue' : cfg.cta}</button>
            </div>
          </article>
          )
        })}
        {list.length === 0 && <p className="cr-empty">Nothing matches. Try another filter or a different search.</p>}
      </main>
    </div>
  )
}

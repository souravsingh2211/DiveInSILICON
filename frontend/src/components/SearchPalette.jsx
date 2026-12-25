import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COURSES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { PROBLEMS } from '../practice/list'
import { OPEN_SEARCH } from './search'
import './SearchPalette.css'

// Site-wide search: Ctrl+K (or Cmd+K) anywhere, or any button that calls openSearch() from ./search.

const KIND_PATH = { interview: '/interview', projects: '/projects', internships: '/internships' }
const KIND_LABEL = { interview: 'Interview prep', projects: 'Project', internships: 'Internship' }

const BASE = [
  ...COURSES.map(c => ({ title: c.title, sub: c.blurb, text: c.skills.join(' '), kind: 'Course', href: `/courses/${c.id}`, rank: 4 })),
  ...Object.entries(CATALOG).flatMap(([kind, cfg]) => cfg.items.map(x => ({
    title: x.title, sub: x.blurb, text: `${x.tag} ${x.skills.join(' ')}`, kind: KIND_LABEL[kind], href: `${KIND_PATH[kind]}/${x.id}`, rank: 3,
  }))),
  ...PROBLEMS.map(p => ({ title: p.title, sub: `${p.topic}, ${p.level.toLowerCase()}`, text: `${p.id} verilog rtl coding problem exercise`, kind: 'Problem', href: `/practice/${p.id}`, rank: 1 })),
  { title: 'RTL practice', sub: `${PROBLEMS.length} problems, checked in your browser.`, text: 'coding verilog problems exercise hdlbits leetcode', kind: 'Page', href: '/practice', rank: 3 },
  { title: 'Timed mock test', sub: 'Ten questions in ten minutes.', text: 'quiz mcq exam aptitude screening', kind: 'Page', href: '/quiz', rank: 2 },
  { title: 'Calculators', sub: 'Slack, FIFO depth, power, baud rate, MTBF, number formats.', text: 'tools setup hold timing hex binary gray converter', kind: 'Page', href: '/tools', rank: 2 },
  { title: 'Glossary', sub: 'VLSI words in plain English.', text: 'dictionary meaning terms definition', kind: 'Page', href: '/glossary', rank: 2 },
  { title: 'Design lab', sub: 'K-map solver, state machine builder, CMOS gates.', text: 'karnaugh map kmap boolean minimise fsm sequence detector transistor nand nor visualizer', kind: 'Page', href: '/lab', rank: 2 },
  { title: 'K-map solver', sub: 'Smallest expression for up to four inputs.', text: 'karnaugh map kmap sop pos boolean minimise', kind: 'Tool', href: '/lab?tool=kmap', rank: 1 },
  { title: 'State machine builder', sub: 'Moore and Mealy machines, with the Verilog.', text: 'fsm sequence detector state diagram', kind: 'Tool', href: '/lab?tool=fsm', rank: 1 },
  { title: 'CMOS gate viewer', sub: 'See which transistors conduct.', text: 'nand nor aoi oai pull-up pull-down logical effort', kind: 'Tool', href: '/lab?tool=cmos', rank: 1 },
  { title: 'Study planner', sub: 'A plan for every week.', text: 'schedule timetable calendar weekly goal', kind: 'Page', href: '/planner', rank: 2 },
  { title: 'Resume builder', sub: 'One page, for VLSI roles.', text: 'cv job internship pdf', kind: 'Page', href: '/resume', rank: 2 },
  { title: 'Cheat sheets', sub: 'Verilog, SystemVerilog, UVM, timing, CMOS, Linux.', text: 'reference syntax formula print pdf revision sdc tcl vim git', kind: 'Page', href: '/cheatsheets', rank: 2 },
  { title: 'My notes', sub: 'Everything you wrote next to a lesson.', text: 'note notebook', kind: 'Page', href: '/notes', rank: 2 },
  { title: 'Study roadmap', sub: 'A step-by-step plan from basics to job-ready.', text: 'plan path start beginner', kind: 'Page', href: '/roadmap', rank: 2 },
  { title: 'Verilog Playground', sub: 'Write and simulate Verilog in the browser.', text: 'simulator code run waveform', kind: 'Page', href: '/playground', rank: 2 },
  { title: 'Dashboard', sub: 'Your progress and account.', text: 'progress account profile password', kind: 'Page', href: '/dashboard', rank: 2 },
  { title: 'All courses', sub: 'Every course along the chip design flow.', text: 'courses', kind: 'Page', href: '/courses', rank: 1 },
  { title: 'Flashcards', sub: 'Revise interview questions card by card.', text: 'revision practice interview quiz', kind: 'Page', href: '/flashcards', rank: 2 },
  { title: 'Pro', sub: 'Open the advanced courses.', text: 'premium payment price unlock buy', kind: 'Page', href: '/pro', rank: 1 },
  { title: 'Help centre', sub: 'Answers about using the site.', text: 'support faq password certificate', kind: 'Page', href: '/help', rank: 1 },
  { title: 'Contact us', sub: 'Ask a question or send feedback.', text: 'support feedback bug email', kind: 'Page', href: '/contact', rank: 1 },
]

// Lessons, questions and milestones come from the larger details file, loaded on first open.
async function loadSteps() {
  const [{ MODULES, STEPS }, { GLOSSARY }] = await Promise.all([import('../details.data'), import('../practice/glossary.data')])
  const all = Object.values(CATALOG).flatMap(c => c.items)
  const where = id => (id.startsWith('i-') ? '/interview/' : id.startsWith('p-') ? '/projects/' : '/internships/') + id
  return [
    ...GLOSSARY.map(([t, , d]) => ({ title: t, sub: d, text: '', kind: 'Word', href: `/glossary?q=${encodeURIComponent(t)}`, rank: 0 })),
    ...Object.entries(MODULES).flatMap(([cid, steps]) => steps.map(s => ({
      title: s.t, sub: COURSES.find(c => c.id === cid)?.title, text: s.d, kind: 'Lesson', href: `/courses/${cid}`, rank: 1,
    }))),
    ...Object.entries(STEPS).flatMap(([id, steps]) => steps.map(s => ({
      title: s.t, sub: all.find(x => x.id === id)?.title, text: s.d, kind: id.startsWith('i-') ? 'Question' : id.startsWith('p-') ? 'Milestone' : 'Checklist', href: where(id), rank: 0,
    }))),
  ]
}

function score(entry, terms) {
  const title = entry.title.toLowerCase()
  const hay = `${title} ${(entry.sub || '').toLowerCase()} ${entry.text.toLowerCase()}`
  let s = entry.rank
  for (const t of terms) {
    if (!hay.includes(t)) return -1
    s += title.startsWith(t) ? 6 : new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(title) ? 4 : title.includes(t) ? 2 : 0.5
  }
  return s
}

export default function SearchPalette() {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [steps, setSteps] = useState(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    const show = () => { setOpen(true); setQ(''); setSel(0) }
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => { if (!o) { setQ(''); setSel(0) } return !o }) }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH, show)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_SEARCH, show) }
  }, [])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    if (!steps) loadSteps().then(setSteps).catch(() => setSteps([]))
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open, steps])

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) return BASE.filter(e => e.kind === 'Page')
    return [...BASE, ...(steps || [])]
      .map(e => ({ e, s: score(e, terms) })).filter(r => r.s >= 0)
      .sort((a, b) => b.s - a.s).slice(0, 12).map(r => r.e)
  }, [q, steps])

  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [sel])

  if (!open) return null
  const go = e => { setOpen(false); nav(e.href) }
  const onKeyDown = e => {
    if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(i => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' && results[sel]) go(results[sel])
  }

  return (
    <div className="sp-back" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false) }}>
      <div className="sp" role="dialog" aria-modal="true" aria-label="Search the site">
        <div className="sp-in">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={inputRef} value={q} onChange={e => { setQ(e.target.value); setSel(0) }} onKeyDown={onKeyDown}
            placeholder="Search courses, lessons, questions, projects…" aria-label="Search" role="combobox"
            aria-expanded="true" aria-controls="sp-list" aria-activedescendant={results[sel] ? `sp-${sel}` : undefined} autoComplete="off" spellCheck="false" />
          <kbd>Esc</kbd>
        </div>
        <ul id="sp-list" className="sp-list" role="listbox" ref={listRef}>
          {!q.trim() && <li className="sp-head" role="presentation">Jump to</li>}
          {results.map((r, i) => (
            <li key={r.href + r.title + i} id={`sp-${i}`} role="option" aria-selected={i === sel}
              onMouseMove={() => setSel(i)} onClick={() => go(r)}>
              <span className="sp-kind">{r.kind}</span>
              <span className="sp-t">{r.title}{r.sub && <small>{r.sub}</small>}</span>
            </li>
          ))}
          {q.trim() && !results.length && <li className="sp-none" role="presentation">{steps ? `Nothing found for “${q}”. Try a topic like FSM, UVM or setup time.` : 'Searching…'}</li>}
        </ul>
        <div className="sp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd><kbd>K</kbd> toggle</span></div>
      </div>
    </div>
  )
}

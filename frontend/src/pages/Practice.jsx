import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { LEVELS, PROBLEMS, TOPICS, XP, solvedXp } from '../practice/list'
import { usePractice } from '../practice/usePractice'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Practice.css'

const EXTRAS = [
  ['/lab', 'Design lab', 'Solve K-maps, build state machines and look inside CMOS gates.'],
  ['/cheatsheets', 'Cheat sheets', 'Verilog, UVM, timing and more on one page each.'],
  ['/quiz', 'Timed mock test', 'Ten questions against the clock, with an explanation for each.'],
  ['/tools', 'Calculators', 'Setup and hold slack, FIFO depth, power, baud rate and more.'],
  ['/glossary', 'Glossary', 'Short, plain meanings for the words engineers throw around.'],
  ['/flashcards', 'Flashcards', 'Interview questions, one card at a time.'],
]

export default function Practice() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { solved, unsaved } = usePractice()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const topic = TOPICS.includes(params.get('topic')) ? params.get('topic') : ''
  const level = LEVELS.includes(params.get('level')) ? params.get('level') : ''
  const open = params.get('show') === 'open'
  const set = (k, v) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return PROBLEMS.filter(p => (!topic || p.topic === topic) && (!level || p.level === level) && (!open || !solved.includes(p.n)) && `${p.title} ${p.topic} ${p.id}`.toLowerCase().includes(s))
  }, [q, topic, level, open, solved])
  const done = PROBLEMS.filter(p => solved.includes(p.n)).length
  const next = PROBLEMS.find(p => !solved.includes(p.n))
  const pct = Math.round(100 * done / PROBLEMS.length)

  return (
    <div className="cr">
      <TopNav active="/practice" />
      <header className="cr-head pr-head">
        <div>
          <h1>RTL practice</h1>
          <p>{PROBLEMS.length} design problems, checked in your browser. Write the module, press Run, and a testbench tells you whether it works.</p>
          <div className="in-acts pr-acts">
            {next
              ? <button type="button" className="cr-go" onClick={() => nav(`/practice/${next.id}`)}>{done ? `Continue: ${next.title}` : 'Solve the first problem'}</button>
              : <button type="button" className="cr-go" onClick={() => nav('/projects')}>All solved. Build a project next</button>}
            {!user && done > 0 && <button type="button" className="cr-pill" onClick={() => nav('/login', { state: { from: '/practice' } })}>Log in to keep your solutions count</button>}
          </div>
          {unsaved && <p className="pr-warn" role="status">Your solved problems are safe in this browser, but could not be saved to your account. They will be sent the next time you open this page.</p>}
        </div>
        <section className="pr-score dt-glass" aria-label="Your progress">
          <b>{done}<i> / {PROBLEMS.length}</i></b>
          <span>problems solved, {solvedXp(solved)} XP</span>
          <div className="cr-bar2" role="progressbar" aria-label="Problems solved" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${pct}%` }} /></div>
          <ul>{LEVELS.map(l => {
            const all = PROBLEMS.filter(p => p.level === l)
            return <li key={l}><span className={`pr-lv pr-${l}`}>{l}</span>{all.filter(p => solved.includes(p.n)).length} of {all.length}</li>
          })}</ul>
        </section>
      </header>

      <div className="cr-bar pr-bar">
        <label className="cr-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" placeholder="Search problems" aria-label="Search problems" value={q} onChange={e => setQ(e.target.value)} />
        </label>
        <div className="cr-chips" role="group" aria-label="Difficulty">
          {['', ...LEVELS].map(l => <button key={l} type="button" aria-pressed={level === l} className={'cr-chip' + (level === l ? ' cr-on' : '')} onClick={() => set('level', l)}>{l || 'Any level'}</button>)}
          <button type="button" aria-pressed={open} className={'cr-chip' + (open ? ' cr-on' : '')} onClick={() => set('show', open ? '' : 'open')}>Not solved yet</button>
        </div>
        <div className="cr-chips pr-topics" role="group" aria-label="Topic">
          {['', ...TOPICS].map(t => <button key={t} type="button" aria-pressed={topic === t} className={'cr-chip' + (topic === t ? ' cr-on' : '')} onClick={() => set('topic', t)}>{t || 'All topics'}</button>)}
        </div>
      </div>

      <main className="pr-list">
        {TOPICS.map(t => {
          const rows = list.filter(p => p.topic === t)
          if (!rows.length) return null
          const all = PROBLEMS.filter(p => p.topic === t)
          return (
            <section key={t} className="pr-topic dt-glass" aria-label={t}>
              <h2>{t}<small>{all.filter(p => solved.includes(p.n)).length} of {all.length} solved</small></h2>
              <ul>{rows.map(p => {
                const ok = solved.includes(p.n)
                return (
                  <li key={p.id}><Link to={`/practice/${p.id}`} className={ok ? 'is-solved' : ''}>
                    <span className="pr-tick" role="img" aria-label={ok ? 'Solved' : 'Not solved'}>{ok && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>
                    <b>{p.title}</b>
                    <span className={`pr-lv pr-${p.level}`}>{p.level}</span>
                    <small>{XP[p.level]} XP</small>
                  </Link></li>
                )
              })}</ul>
            </section>
          )
        })}
        {!list.length && <p className="cr-empty">{open && !q && !level && !topic ? 'You have solved every problem. Well done.' : 'No problem matches. Try another filter.'}</p>}
      </main>

      <section className="pr-extra" aria-labelledby="pr-more">
        <h2 className="dt-h2" id="pr-more">Also useful</h2>
        <div className="dt-rel">{EXTRAS.map(([to, t, d]) => <Link key={to} to={to} className="dt-link dt-glass"><b>{t}</b><small>{d}</small></Link>)}</div>
      </section>
    </div>
  )
}

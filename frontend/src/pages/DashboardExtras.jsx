import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProgress, itemKey } from '../ProgressContext'
import { CATALOG } from '../catalog.data'
import { STAGES } from '../courses.data'
import { STEPS } from '../details.data'
import { PROBLEMS, solvedXp } from '../practice/list'
import { ANNOUNCEMENTS, currentNews } from '../announcements.data'
import './DashboardExtras.css'

// ---------- XP and levels: 10 XP a step, 25 for a project milestone ----------
const LEVELS = [[0, 'Sand'], [50, 'Wafer'], [150, 'Transistor'], [300, 'Logic Gate'], [500, 'Flip-Flop'], [800, 'ALU'], [1200, 'Processor'], [1700, 'SoC']]

export function levelOf(all, solved) {
  const xp = all.reduce((a, x) => a + x.done * (x.kind === 'projects' ? 25 : 10), solvedXp(solved))
  const i = LEVELS.findLastIndex(([min]) => xp >= min)
  const next = LEVELS[i + 1]
  return { xp, n: i + 1, name: LEVELS[i][1], next, p: next ? Math.round(100 * (xp - LEVELS[i][0]) / (next[0] - LEVELS[i][0])) : 100 }
}

export function LevelCard({ level }) {
  return (
    <section className="dbx-card dt-glass dx-level" aria-labelledby="h-lvl">
      <div className="dbx-card-h"><h2 id="h-lvl">Level {level.n}: {level.name}</h2><span>{level.xp} XP</span></div>
      <div className="dx-chips" aria-hidden="true">{LEVELS.map(([, name], i) => <i key={name} className={i < level.n ? 'on' : ''} title={name} />)}</div>
      <div className="cr-bar2" role="progressbar" aria-label="Progress to the next level" aria-valuenow={level.p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${level.p}%` }} /></div>
      <p className="dbx-tip">{level.next ? `${level.next[0] - level.xp} XP to ${level.next[1]}. A module or question gives 10 XP, an RTL problem 10 to 30, a project milestone 25.` : 'Top level reached. You went from sand to a full SoC.'}</p>
    </section>
  )
}

// ---------- Weekly goal, kept in this browser ----------
const GOALS = [5, 10, 20, 35]
export function GoalCard({ steps }) {
  const [goal, setGoal] = useState(() => { try { const g = Number(localStorage.getItem('dis_goal')); return GOALS.includes(g) ? g : 10 } catch { return 10 } })
  const pick = g => { setGoal(g); try { localStorage.setItem('dis_goal', g) } catch { /* storage blocked */ } }
  const p = Math.min(100, Math.round(100 * steps / goal))
  return (
    <section className="dbx-card dt-glass" aria-labelledby="h-goal">
      <div className="dbx-card-h"><h2 id="h-goal">7-day goal</h2><span>{steps} of {goal} steps</span></div>
      <div className="cr-bar2 dx-goal" role="progressbar" aria-label="7-day goal" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${p}%` }} /></div>
      <p className="dbx-tip">{steps >= goal ? 'Goal reached. Try a bigger one next.' : `${goal - steps} more ${goal - steps === 1 ? 'step' : 'steps'} to go. Any module, question, RTL problem or milestone counts.`}</p>
      <div className="dx-goals" role="group" aria-label="Steps in 7 days">{GOALS.map(g => <button key={g} type="button" className="dt-btn" aria-pressed={g === goal} onClick={() => pick(g)}>{g}</button>)}</div>
    </section>
  )
}

// ---------- Question of the day ----------
const QUESTIONS = CATALOG.interview.items.filter(x => x.tag === 'Question bank').flatMap(b => STEPS[b.id].map((s, i) => ({ ...s, i, bank: b })))
export function DailyQuestion({ now }) {
  const nav = useNavigate()
  const { steps, toggle } = useProgress()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5)
  const q = QUESTIONS[(day * 7) % QUESTIONS.length]   // 7 shares no factor with 30, so every question comes up before one repeats
  const key = itemKey('interview', q.bank.id)
  const done = steps(key).includes(q.i)
  const mark = async () => { setBusy(true); setError(''); try { await toggle(key, q.i) } catch (e) { setError(e.message) } finally { setBusy(false) } }
  return (
    <section className="dbx-card dt-glass dx-daily" aria-labelledby="h-day">
      <div className="dbx-card-h"><h2 id="h-day">Question of the day</h2><span>{q.bank.title}</span></div>
      <h3>{q.t}</h3>
      {q.d && <p>{q.d}</p>}
      {open && <div className="dt-ans">{q.a}</div>}
      <div className="dt-acts">
        <button type="button" className="dt-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide answer' : 'Show answer'}</button>
        {done ? <span className="dx-done">Practised ✓</span> : open && <button type="button" className="dt-btn dt-on" disabled={busy} onClick={mark}>Got it, +10 XP</button>}
        <button type="button" className="dbx-link" onClick={() => nav(`/flashcards?deck=${q.bank.id}`)}>More like this →</button>
      </div>
      {error && <p className="db-msg db-bad" role="alert">{error}</p>}
    </section>
  )
}

// ---------- Badges ----------
const BUGS = PROBLEMS.filter(p => p.topic === 'Find the bug')
export function Badges({ all, best, solved }) {
  const sum = kind => all.filter(x => !kind || x.kind === kind).reduce((a, x) => a + x.done, kind ? 0 : solved.length)
  const full = kind => all.filter(x => x.kind === kind && x.p === 100).length
  const base = all.filter(x => x.stage === STAGES[0].id)
  const list = [
    ['First light', 'Finish one step', sum(), 1, 'M13 3L5 14h6l-1 7 8-11h-6z'],
    ['Three in a row', 'Learn 3 days in a row', best, 3, 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z'],
    ['Clocked in', 'Keep a 7-day streak', best, 7, 'M3 16h4V8h5v8h5V8h4'],
    ['Interview warm-up', 'Practise 10 questions', sum('interview'), 10, CATALOG.interview.icon],
    ['RTL coder', 'Solve 10 RTL problems', solved.length, 10, 'M8 7l-5 5 5 5M16 7l5 5-5 5'],
    ['Bug hunter', 'Solve every bug problem', BUGS.filter(p => solved.includes(p.n)).length, BUGS.length, 'M12 7a4 5 0 0 1 4 5v2a4 5 0 0 1-8 0v-2a4 5 0 0 1 4-5M12 7V4M8 11H4M20 11h-4M8 15H5M19 15h-3'],
    ['Strong base', 'Finish the Foundations stage', base.reduce((a, x) => a + x.done, 0), base.reduce((a, x) => a + x.total, 0), STAGES[0].icon],
    ['Certified', 'Complete a course', full('courses'), 1, 'M12 3a6 6 0 1 0 0 12a6 6 0 0 0 0-12M9 14l-1 7 4-2 4 2-1-7'],
    ['Builder', 'Complete a project', full('projects'), 1, CATALOG.projects.icon],
    ['Century', 'Finish 100 steps', sum(), 100, STAGES[3].icon],
  ]
  const won = list.filter(b => b[2] >= b[3]).length
  return (
    <section aria-labelledby="h-badge">
      <h2 className="dbx-h2" id="h-badge">Badges <small className="dx-count">{won} of {list.length}</small></h2>
      <ul className="dx-badges">
        {list.map(([name, how, have, need, icon]) => (
          <li key={name} className={'dt-glass' + (have >= need ? ' on' : '')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
            <b>{name}</b><span>{how}</span><small>{have >= need ? 'Earned' : `${have} of ${need}`}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function WhatsNew({ user, now }) {
  const nav = useNavigate()
  const news = currentNews(user, now).slice(0, 4)
  if (!ANNOUNCEMENTS.length || !news.length) return null
  return (
    <section className="dbx-card dt-glass" aria-labelledby="h-new">
      <div className="dbx-card-h"><h2 id="h-new">What’s new</h2></div>
      <ul className="dx-news">{news.map(a => <li key={a.id}><span className="cr-tag">{a.tag}</span><p>{a.text}</p>{a.to !== '/dashboard' && <button type="button" className="dbx-link" onClick={() => nav(a.to)}>{a.cta} →</button>}</li>)}</ul>
    </section>
  )
}

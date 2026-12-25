import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { api } from '../api'
import { STAGES, COURSES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { MODULES, STEPS } from '../details.data'
import { isLocked, PRO_COURSES } from '../billing'
import { PROBLEMS } from '../practice/list'
import { usePractice } from '../practice/usePractice'
import PromoBanner from '../components/PromoBanner'
import { Badges, DailyQuestion, GoalCard, LevelCard, WhatsNew, levelOf } from './DashboardExtras'
import { PlanCard } from './Planner'
import { TOOLKIT } from '../toolkit'
import TopNav from '../TopNav'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Dashboard.css'

const LABEL = { courses: 'Course', interview: 'Interview prep', projects: 'Project', internships: 'Internship track' }
const WEEKS = 20

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

function Ring({ p, size = 120, stroke = 10, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <div className="dbx-ring" style={{ width: size, height: size }} role="img" aria-label={`${p}% complete`}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="dbx-ring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="dbx-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} />
      </svg>
      <div className="dbx-ring-in">{children}</div>
    </div>
  )
}

function Bar({ p }) {
  return <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>
}

// Every course and catalog item, with how far the learner is and what comes next.
function useLearning() {
  const { map, ready } = useProgress()
  return useMemo(() => {
    const entry = (kind, item, steps) => {
      const key = itemKey(kind, item.id)
      const done = (map[key] || []).filter(i => i < steps.length)
      const nextIdx = steps.findIndex((_, i) => !done.includes(i))
      return { ...item, kind, key, steps, total: steps.length, done: done.length,
        p: steps.length ? Math.round(100 * done.length / steps.length) : 0,
        next: nextIdx >= 0 ? steps[nextIdx] : null, nextIdx, href: `/${kind}/${item.id}` }
    }
    const courses = COURSES.map(c => entry('courses', c, MODULES[c.id] || []))
    const others = Object.keys(CATALOG).flatMap(kind => CATALOG[kind].items.map(x => entry(kind, x, STEPS[x.id] || [])))
    return { courses, others, all: [...courses, ...others], ready }
  }, [map, ready])
}

function useActivity(map) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let live = true
    api('/progress/activity').then(d => { if (live) setData(d) }).catch(() => { if (live) setData({ days: {}, last_item: null }) })
    return () => { live = false }
  }, [map])   // refresh after any progress change
  return data
}

function streaks(days, today) {
  let cur = 0
  let d = days[ymd(today)] ? today : addDays(today, -1)   // today not done yet does not break the streak
  while (days[ymd(d)]) { cur++; d = addDays(d, -1) }
  let best = 0, run = 0, prev = null
  for (const k of Object.keys(days).sort()) {
    const t = new Date(k + 'T00:00:00')
    run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1
    best = Math.max(best, run); prev = t
  }
  return { cur, best: Math.max(best, cur) }
}

function Heatmap({ days, today }) {
  // columns are weeks (Monday first), the last column ends with today
  const end = today, offset = (end.getDay() + 6) % 7
  const start = addDays(end, -(WEEKS - 1) * 7 - offset)
  const cols = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, r) => addDays(start, w * 7 + r)))
  const level = n => (!n ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4)
  // label a column when its month starts, but skip a label squeezed in right before the next one
  const starts = cols.map((col, i) => i === 0 || col[0].getMonth() !== cols[i - 1][0].getMonth())
  const months = cols.map((col, i) => (starts[i] && !(i === 0 && starts[1]) && !(i === 0 && starts[2]) ? col[0].toLocaleString('en', { month: 'short' }) : ''))
  return (
    <div className="dbx-heat">
      <div className="dbx-heat-m" aria-hidden="true">{months.map((m, i) => <span key={i}>{m}</span>)}</div>
      <div className="dbx-heat-g" role="img" aria-label={`Activity for the last ${WEEKS} weeks`}>
        {cols.map((col, i) => (
          <div key={i} className="dbx-heat-c">
            {col.map(d => {
              const n = days[ymd(d)] || 0
              return <i key={ymd(d)} className={d > end ? 'dbx-l-x' : `dbx-l${level(n)}`} title={d > end ? '' : `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: ${plural(n, 'step')}`} />
            })}
          </div>
        ))}
      </div>
      <div className="dbx-heat-k" aria-hidden="true">Less <i className="dbx-l0" /><i className="dbx-l1" /><i className="dbx-l2" /><i className="dbx-l3" /><i className="dbx-l4" /> More</div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { map } = useProgress()
  const nav = useNavigate()
  const { courses, others, all, ready } = useLearning()
  const activity = useActivity(map)
  const { solved } = usePractice()
  const [now] = useState(() => new Date())
  const first = (user?.name || '').split(' ')[0] || 'there'
  const hour = now.getHours()
  const hello = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const days = activity?.days || {}
  const { cur: streak, best } = streaks(days, now)
  const doneToday = days[ymd(now)] || 0
  const weekSteps = Array.from({ length: 7 }, (_, i) => days[ymd(addDays(now, -i))] || 0).reduce((a, b) => a + b, 0)

  const totalModules = courses.reduce((a, c) => a + c.total, 0)
  const doneModules = courses.reduce((a, c) => a + c.done, 0)
  const overall = totalModules ? Math.round(100 * doneModules / totalModules) : 0
  const bank = others.filter(o => o.kind === 'interview')
  const qDone = bank.reduce((a, c) => a + c.done, 0), qTotal = bank.reduce((a, c) => a + c.total, 0)
  const projects = others.filter(o => o.kind === 'projects')
  const msDone = projects.reduce((a, c) => a + c.done, 0)

  const activeCourses = courses.filter(c => c.p > 0 && c.p < 100).sort((a, b) => b.p - a.p)
  const finished = courses.filter(c => c.p === 100)
  const startedOther = others.filter(c => c.p > 0).sort((a, b) => (a.p === 100) - (b.p === 100) || b.p - a.p)

  // a locked Pro course offers only its first module
  const canOpen = x => !isLocked(x, user) || x.nextIdx === 0

  // "Continue": the item touched most recently if unfinished, else the furthest-along course, else the first course
  const last = activity?.last_item && all.find(x => x.key === activity.last_item)
  const resume = [last, ...activeCourses].find(x => x && x.p < 100 && canOpen(x)) || courses.find(c => c.p < 100 && canOpen(c))

  // Suggestions: next course on the flow, a project and a question bank not started yet
  const nextCourse = courses.find(c => c.p === 0 && c.id !== resume?.id && !isLocked(c, user))
  const levelOrder = { Beginner: 0, Intermediate: 1, Advanced: 2 }
  const nextProject = projects.filter(c => c.p === 0).sort((a, b) => levelOrder[a.tag] - levelOrder[b.tag])[0]
  const nextBank = bank.find(c => c.p === 0)
  const ideas = [nextCourse, nextProject, nextBank].filter(Boolean)

  // Banners at the top: the most useful next thing first
  const nextProblem = PROBLEMS.find(p => !solved.includes(p.n))
  const banners = [
    nextProblem && { id: 'rtl', kicker: 'RTL practice', title: solved.length ? `Next problem: ${nextProblem.title}` : 'Write your first module', text: `${solved.length} of ${PROBLEMS.length} problems solved. The simulator checks your code.`, cta: 'Solve it', to: `/practice/${nextProblem.id}`, tone: 'blue', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5' },
    !user?.pro && { id: 'pro', kicker: 'Pro', title: `${PRO_COURSES.length} advanced courses, one payment`, text: 'UVM, STA, physical design, DFT and more. Read the first module of each for free.', cta: 'See Pro', to: '/pro', tone: 'plum', icon: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8Z' },
    { id: 'cards', kicker: 'Quick revision', title: 'Five minutes of flashcards', text: `${qDone} of ${qTotal} interview questions practised so far. Flip a few more.`, cta: 'Start flashcards', to: '/flashcards', tone: 'teal', icon: 'M7 7h13v13H7zM4 16V4h12' },
    nextProject && { id: 'build', kicker: 'Build something', title: nextProject.title, text: `${nextProject.blurb} ${nextProject.meta[0]}.`, cta: 'Open project', to: nextProject.href, tone: 'blue', icon: CATALOG.projects.icon },
  ].filter(Boolean)
  const level = levelOf(all, solved)

  const stages = STAGES.map((s, i) => {
    const cs = courses.filter(c => c.stage === s.id)
    const t = cs.reduce((a, c) => a + c.total, 0), d = cs.reduce((a, c) => a + c.done, 0)
    return { ...s, n: i + 1, p: t ? Math.round(100 * d / t) : 0, courses: cs.length }
  })
  const here = stages.find(s => s.p < 100) || stages[stages.length - 1]

  const open = x => nav(x.kind === 'courses' && x.nextIdx >= 0 ? `/courses/${x.id}` : x.href)

  return (
    <div className="cr">
      <TopNav active="/dashboard" />
      <main className="dbx">
        <PromoBanner slides={banners} label="Picked for you" />

        {/* hero */}
        <section className="dbx-hero dt-glass" data-tilt="subtle">
          <div className="dbx-hero-l">
            <div className="dbx-hi">
              <span className="dbx-av" aria-hidden="true">{first[0]?.toUpperCase()}</span>
              <div>
                <p className="dbx-eyebrow">{hello}</p>
                <h1>{first}, {streak > 1 ? `you are on a ${streak}-day streak.` : doneToday ? 'nice work today.' : 'ready to learn something new?'}</h1>
              </div>
            </div>
            {ready && resume && (
              <button type="button" className="dbx-resume" onClick={() => open(resume)}>
                <span className="dbx-resume-k">{resume.p > 0 ? 'Continue where you left off' : 'Start here'} · {LABEL[resume.kind]}</span>
                <b>{resume.title}</b>
                {resume.next && <span className="dbx-resume-n">Next: {resume.next.t}</span>}
                <span className="dbx-resume-bar"><Bar p={resume.p} /><em>{resume.p}%</em></span>
                <span className="dbx-resume-go" aria-hidden="true">→</span>
              </button>
            )}
          </div>
          <div className="dbx-hero-r">
            <Ring p={overall} size={150} stroke={12}><b>{overall}%</b><small>of all courses</small></Ring>
            <p>{doneModules} of {totalModules} modules · you are in <b>Stage {here.n}: {here.label}</b></p>
          </div>
        </section>

        {/* stats */}
        <section className="dbx-stats" aria-label="Your numbers">
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic dbx-ic-fire" aria-hidden="true">🔥</span><b>{streak}</b><small>day streak{best > streak ? ` · best ${best}` : ''}</small></div>
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic" aria-hidden="true">📘</span><b>{doneModules}</b><small>modules done</small></div>
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic" aria-hidden="true">💬</span><b>{qDone}<i>/{qTotal}</i></b><small>interview questions</small></div>
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic" aria-hidden="true">💻</span><b>{solved.length}<i>/{PROBLEMS.length}</i></b><small>RTL problems</small></div>
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic" aria-hidden="true">🛠️</span><b>{msDone}</b><small>project milestones</small></div>
          <div className="dbx-stat dt-glass" data-tilt="subtle"><span className="dbx-ic" aria-hidden="true">🎓</span><b>{finished.length}</b><small>{finished.length === 1 ? 'certificate' : 'certificates'}</small></div>
        </section>

        <div className="dx-three">
          <DailyQuestion now={now} />
          <LevelCard level={level} />
          <GoalCard steps={weekSteps} />
        </div>

        <div className="dbx-two">
          <PlanCard now={now} />
          <section className="dbx-card dt-glass" aria-labelledby="h-kit">
            <div className="dbx-card-h"><h2 id="h-kit">Your tools</h2></div>
            <ul className="dx-kit">{TOOLKIT.map(t => <li key={t.to}><Link to={t.to}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>{t.title}</Link></li>)}</ul>
          </section>
        </div>

        <div className="dbx-two">
          {/* activity */}
          <section className="dbx-card dt-glass" data-tilt="subtle" aria-labelledby="h-act">
            <div className="dbx-card-h">
              <h2 id="h-act">Activity</h2>
              <span>{plural(weekSteps, 'step')} this week</span>
            </div>
            {activity ? <Heatmap days={days} today={now} /> : <p className="dt-note">Loading…</p>}
            <div className="dbx-mini">
              <span><b>{Object.keys(days).length}</b> active days</span>
              <span><b>{best}</b> best streak</span>
              <span><b>{Object.values(days).reduce((a, b) => a + b, 0)}</b> steps in total</span>
            </div>
            <p className="dbx-tip">{doneToday ? `You finished ${plural(doneToday, 'step')} today. Keep it going!` : streak ? 'Finish one step today to keep your streak alive.' : 'Mark one module or question done each day to build a streak.'}</p>
          </section>

          {/* learning path */}
          <section className="dbx-card dt-glass" data-tilt="subtle" aria-labelledby="h-path">
            <div className="dbx-card-h">
              <h2 id="h-path">Your path</h2>
              <button type="button" className="dbx-link" onClick={() => nav('/roadmap')}>Roadmap →</button>
            </div>
            <ol className="dbx-path">
              {stages.map(s => (
                <li key={s.id} className={s.p === 100 ? 'is-done' : s.id === here.id ? 'is-here' : ''}>
                  <span className="dbx-path-n">{s.p === 100 ? '✓' : s.n}</span>
                  <div><b>{s.label}</b><Bar p={s.p} /></div>
                  <em>{s.p}%</em>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* continue */}
        {ready && activeCourses.length > 0 && (
          <section aria-labelledby="h-cont">
            <h2 className="dbx-h2" id="h-cont">Continue learning</h2>
            <div className="dbx-grid">
              {activeCourses.map(c => (
                <button key={c.id} type="button" className="dbx-item dt-glass" data-tilt onClick={() => open(c)}>
                  <Ring p={c.p} size={58} stroke={6}><b className="dbx-sm">{c.p}%</b></Ring>
                  <div>
                    <small>{STAGES.find(s => s.id === c.stage).label}</small>
                    <b>{c.title}</b>
                    {c.next && <span>Next: {c.next.t}</span>}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* suggestions */}
        {ready && ideas.length > 0 && (
          <section aria-labelledby="h-next">
            <h2 className="dbx-h2" id="h-next">Up next for you</h2>
            <div className="dbx-grid">
              {ideas.map(x => (
                <button key={x.key} type="button" className="dbx-idea dt-glass" data-tilt onClick={() => nav(x.href)}>
                  <span className="cr-tag">{LABEL[x.kind]}{x.tag && x.kind !== 'courses' ? ` · ${x.tag}` : x.level ? ` · ${x.level}` : ''}</span>
                  <b>{x.title}</b>
                  <span>{x.blurb}</span>
                  <em>Start →</em>
                </button>
              ))}
            </div>
          </section>
        )}

        <Badges all={all} best={best} solved={solved} />

        {/* practice, projects, internships */}
        {ready && startedOther.length > 0 && (
          <section aria-labelledby="h-prac">
            <h2 className="dbx-h2" id="h-prac">Practice, projects and internships</h2>
            <div className="dbx-grid">
              {startedOther.map(c => (
                <button key={c.key} type="button" className="dbx-item dt-glass" data-tilt onClick={() => nav(c.href)}>
                  <Ring p={c.p} size={58} stroke={6}><b className="dbx-sm">{c.p === 100 ? '✓' : c.p + '%'}</b></Ring>
                  <div>
                    <small>{LABEL[c.kind]}</small>
                    <b>{c.title}</b>
                    <span>{c.p === 100 ? 'Completed' : `${c.done} of ${c.total} done`}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* certificates */}
        <section aria-labelledby="h-cert">
          <h2 className="dbx-h2" id="h-cert">Certificates</h2>
          {finished.length ? (
            <div className="dbx-grid">
              {finished.map(c => (
                <button key={c.id} type="button" className="dbx-cert dt-glass" data-tilt onClick={() => nav(`/courses/${c.id}`)}>
                  <span className="dbx-cert-ic" aria-hidden="true">🎓</span>
                  <div><b>{c.title}</b><span>{c.skills.join(' · ')}</span></div>
                  <em>View →</em>
                </button>
              ))}
            </div>
          ) : (
            <p className="dbx-empty dt-glass">Finish every module of a course to earn its certificate. {activeCourses[0] ? <>You are closest with <b>{activeCourses[0].title}</b> ({activeCourses[0].p}%).</> : null}</p>
          )}
        </section>

        <WhatsNew user={user} now={now} />

        {/* account */}
        <details className="dbx-acct dt-glass">
          <summary><span>Account settings</span><small>{user?.email}</small></summary>
          <Account />
        </details>
      </main>
    </div>
  )
}

function Msg({ m }) {
  return m ? <p className={'db-msg ' + (m[0] ? 'db-ok' : 'db-bad')} role={m[0] ? 'status' : 'alert'}>{m[1]}</p> : null
}

function Account() {
  const { user, updateProfile, changePassword } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' })
  const [msg, setMsg] = useState({})   // { name: [ok, text], pw: [ok, text] }
  const [busy, setBusy] = useState('')

  const run = async (which, fn) => {
    setBusy(which); setMsg(m => ({ ...m, [which]: null }))
    try { const text = await fn(); setMsg(m => ({ ...m, [which]: [true, text] })) }
    catch (e) { setMsg(m => ({ ...m, [which]: [false, e.message || 'Something went wrong'] })) }
    finally { setBusy('') }
  }

  const saveName = e => {
    e.preventDefault()
    run('name', async () => { await updateProfile({ name }); return 'Name updated.' })
  }
  const savePw = e => {
    e.preventDefault()
    run('pw', async () => {
      if (pw.new_password !== pw.confirm) throw new Error('The new passwords do not match')
      await changePassword(pw)
      setPw({ current_password: '', new_password: '', confirm: '' })
      return 'Password changed.'
    })
  }

  return (
    <div className="db-acct">
      <form onSubmit={saveName}>
        <h3>Profile</h3>
        <label htmlFor="ac-name">Name</label>
        <input id="ac-name" value={name} maxLength={80} onChange={e => setName(e.target.value)} required />
        <label htmlFor="ac-email">Email</label>
        <input id="ac-email" value={user?.email || ''} disabled />
        <Msg m={msg.name} />
        <button type="submit" className="cr-go" disabled={busy === 'name' || !name.trim() || name.trim() === user?.name}>{busy === 'name' ? 'Saving…' : 'Save'}</button>
      </form>

      {user?.has_password ? (
        <form onSubmit={savePw}>
          <h3>Change password</h3>
          <label htmlFor="ac-cur">Current password</label>
          <input id="ac-cur" type="password" autoComplete="current-password" value={pw.current_password} onChange={e => setPw({ ...pw, current_password: e.target.value })} required />
          <label htmlFor="ac-new">New password</label>
          <input id="ac-new" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" value={pw.new_password} onChange={e => setPw({ ...pw, new_password: e.target.value })} required />
          <label htmlFor="ac-cf">Confirm new password</label>
          <input id="ac-cf" type="password" autoComplete="new-password" minLength={8} value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} required />
          <Msg m={msg.pw} />
          <button type="submit" className="cr-go" disabled={busy === 'pw'}>{busy === 'pw' ? 'Saving…' : 'Change password'}</button>
        </form>
      ) : (
        <div>
          <h3>Sign-in method</h3>
          <p className="dt-note" style={{ marginTop: 8 }}>You sign in with Google or Microsoft, so there is no password to manage here.</p>
        </div>
      )}
    </div>
  )
}

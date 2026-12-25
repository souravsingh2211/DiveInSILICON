import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress } from '../ProgressContext'
import { PATHS } from '../planner/paths'
import { HOURS, calendar, groupsOf, readPlan, tasksOf, toDate, totalHours, weeksOf, writePlan, ymd } from '../planner/plan'
import { useDone } from '../planner/usePlan'
import TopNav from '../TopNav'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Info.css'
import './Tools.css'
import './Pro.css'
import './Planner.css'

const nice = (d, year) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) })
const h = x => `${Math.max(1, Math.round(x))} h`

export default function Planner() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { ready } = useProgress()
  const isDone = useDone()
  const [params, setParams] = useSearchParams()
  const [today] = useState(() => toDate(ymd(new Date())))
  const [plan, setPlan] = useState(readPlan)
  const asked = PATHS.find(p => p.id === params.get('path'))?.id
  const [editing, setEditing] = useState(!plan || !!asked)
  const [form, setForm] = useState(() => ({ path: asked || plan?.path || 'rtl', hours: plan?.hours || 10, start: plan && toDate(plan.start) > today ? plan.start : ymd(today), free: plan ? plan.free : !user?.pro, extras: plan ? plan.extras : true, by: '' }))
  const set = part => setForm(f => ({ ...f, ...part }))

  // What the form would give. Finished work is left out.
  const draft = useMemo(() => {
    const skip = tasksOf({ ...form, free: false, extras: true }).filter(isDone).map(t => t.id)
    const okStart = !!form.start && !Number.isNaN(toDate(form.start).getTime())
    const left = totalHours(tasksOf(form).filter(t => !skip.includes(t.id)))
    const made = okStart ? weeksOf({ ...form, skip }) : []
    const days = okStart && form.by ? Math.round((toDate(form.by) - toDate(form.start)) / 864e5) + 1 : 0
    return { skip, okStart, left, weeks: made, need: days > 0 ? left / (days / 7) : null, days }
  }, [form, isDone])

  const store = p => { writePlan(p); setPlan(p) }
  const create = e => {
    e.preventDefault()
    if (!draft.okStart || !draft.weeks.length) return
    store({ path: form.path, hours: form.hours, start: form.start, free: form.free, extras: form.extras, skip: draft.skip })
    setEditing(false); setParams({}, { replace: true }); window.scrollTo(0, 0)
  }

  return (
    <div className="cr">
      <TopNav active="/roadmap" />
      <main className="dt tl-page pl">
        <button type="button" className="dt-back" onClick={() => nav('/roadmap')}>&larr; Roadmap</button>
        {editing || !plan ? <>
          <h1>Study planner</h1>
          <p className="in-lead">Say where you want to go and how much time you have. You get a plan for every week, with the lessons, problems and projects to do.</p>
          <form className="pl-form tl dt-glass" onSubmit={create}>
            <fieldset><legend>Your goal</legend>
              <div className="cr-chips">{PATHS.map(p => <button key={p.id} type="button" className={'cr-chip' + (form.path === p.id ? ' cr-on' : '')} aria-pressed={form.path === p.id} onClick={() => set({ path: p.id })}>{p.label}</button>)}</div>
              <p>{PATHS.find(p => p.id === form.path).description}</p>
            </fieldset>
            <div className="pl-fields">
              <label><span>Hours a week: <b>{form.hours}</b></span><input type="range" min={HOURS[0]} max={HOURS[1]} value={form.hours} onChange={e => set({ hours: Number(e.target.value) })} /></label>
              <label><span>Start on</span><input type="date" value={form.start} required aria-invalid={!draft.okStart} onChange={e => set({ start: e.target.value })} /></label>
              <label><span>Finish by <small>(optional)</small></span><input type="date" value={form.by} min={form.start} onChange={e => set({ by: e.target.value })} /></label>
            </div>
            <div className="pl-opts">
              <label><input type="checkbox" checked={form.extras} onChange={e => set({ extras: e.target.checked })} />Add RTL problems, interview questions and projects</label>
              <label><input type="checkbox" checked={form.free} onChange={e => set({ free: e.target.checked })} />Free courses only</label>
            </div>
            <div className="pl-sum" aria-live="polite">
              {!ready ? <p>Loading your progress…</p> : !draft.okStart ? <p>Choose a start date.</p> : !draft.weeks.length ? <p>You have finished everything on this path. Pick another goal.</p> : <>
                <p><b>{draft.weeks.length} {draft.weeks.length === 1 ? 'week' : 'weeks'}</b>, done around {nice(draft.weeks.at(-1).to, true)}. {Math.round(draft.left)} hours of work{draft.skip.length > 0 && ', without what you have already finished'}.</p>
                {form.by && (draft.days <= 0 ? <p>The finish date is before the start date.</p> : draft.need > HOURS[1]
                  ? <p>To finish by {nice(toDate(form.by), true)} you would need {Math.ceil(draft.need)} hours a week. That is more than a full-time job. Choose a later date, or leave some parts out.</p>
                  : <p>To finish by {nice(toDate(form.by), true)} you need about {Math.max(1, Math.ceil(draft.need))} hours a week. {Math.max(HOURS[0], Math.ceil(draft.need)) !== form.hours && <button type="button" className="dt-btn" onClick={() => set({ hours: Math.max(HOURS[0], Math.ceil(draft.need)) })}>Use {Math.max(HOURS[0], Math.ceil(draft.need))} hours</button>}</p>)}
              </>}
            </div>
            <div className="dt-acts"><button type="submit" className="cr-go" disabled={!ready || !draft.okStart || !draft.weeks.length}>{plan ? 'Save the new plan' : 'Make my plan'}</button>{plan && <button type="button" className="cr-pill" onClick={() => { setEditing(false); setParams({}, { replace: true }) }}>Cancel</button>}</div>
          </form>
        </> : <Plan plan={plan} today={today} isDone={isDone} ready={ready} user={user} onEdit={() => { set({ path: plan.path, hours: plan.hours, free: plan.free, extras: plan.extras }); setEditing(true) }} onStore={store} onRemove={() => { if (window.confirm('Remove this plan? Your progress stays.')) { store(null); setEditing(true) } }} />}
      </main>
    </div>
  )
}

function Plan({ plan, today, isDone, ready, user, onEdit, onStore, onRemove }) {
  const nav = useNavigate()
  const weeks = useMemo(() => weeksOf(plan), [plan])
  const all = weeks.flatMap(w => w.tasks), done = all.filter(isDone).length
  const now = weeks.findIndex(w => today >= w.from && today <= w.to), over = weeks.length > 0 && today > weeks.at(-1).to
  const at = over ? weeks.length : now
  const late = ready ? weeks.slice(0, Math.max(0, at)).flatMap(w => w.tasks).filter(t => !isDone(t)) : []
  const p = all.length ? Math.round(100 * done / all.length) : 0
  const path = PATHS.find(x => x.id === plan.path)

  const replan = () => onStore({ ...plan, start: ymd(today), skip: [...new Set([...plan.skip, ...all.filter(isDone).map(t => t.id)])] })
  const download = () => {
    const url = URL.createObjectURL(new Blob([calendar(weeks, location.origin)], { type: 'text/calendar' }))
    Object.assign(document.createElement('a'), { href: url, download: 'vlsi-study-plan.ics' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <>
    <h1>{path.label} plan</h1>
    <p className="in-lead">{plan.hours} hours a week, {nice(weeks[0].from, true)} to {nice(weeks.at(-1).to, true)}.</p>
    <section className="pl-top tl dt-glass" aria-label="Where you are">
      <div>
        <h2>{p === 100 ? 'Plan finished' : now >= 0 ? `Week ${now + 1} of ${weeks.length}` : over ? 'The planned time is over' : `Starts on ${nice(weeks[0].from)}`}</h2>
        <div className="cr-bar2" role="progressbar" aria-label="Plan" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${p}%` }} /></div>
        <p>{done} of {all.length} tasks done.{late.length > 0 ? ` ${late.length} from earlier weeks ${late.length === 1 ? 'is' : 'are'} still open.` : now > 0 && p < 100 ? ' You are on track.' : ''}</p>
        {!user && <p className="dt-note"><button type="button" onClick={() => nav('/login', { state: { from: '/planner' } })}>Log in</button> to tick off lessons. RTL problems count without an account too.</p>}
      </div>
      <div className="dt-acts">
        {late.length > 0 && <button type="button" className="cr-go" onClick={replan}>Plan again from today</button>}
        <button type="button" className="dt-btn" onClick={onEdit}>Change plan</button>
        <button type="button" className="dt-btn" onClick={download}>Add to my calendar</button>
        <button type="button" className="dt-btn" onClick={onRemove}>Remove</button>
      </div>
    </section>
    <div className="pl-weeks">{weeks.map((w, i) => {
      const ok = w.tasks.filter(isDone).length
      return (
        <details key={`${plan.start}-${i}`} className={'dt-glass' + (i === now ? ' is-now' : '')} open={i === now || (now < 0 && i === 0)}>
          <summary><b>Week {w.n}</b><span>{nice(w.from)} to {nice(w.to)}</span>{i === now && <em>This week</em>}<small>{ok === w.tasks.length ? 'Done ✓' : `${ok} of ${w.tasks.length} done, ${h(w.hours)}`}</small></summary>
          {!w.tasks.length && <p>Carry on with the task from last week.</p>}
          {groupsOf(w.tasks).map((g, k) => (
            <section key={k}><h3>{g.group}{g.pro && !user?.pro && <span className="pro-tag">Pro</span>}<small>{h(totalHours(g.tasks))}</small></h3>
              <ul>{g.tasks.map(t => <li key={t.id} className={isDone(t) ? 'is-done' : ''}><span className="pl-tick" role="img" aria-label={isDone(t) ? 'Done' : 'Open'}>{isDone(t) && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span><Link to={t.to}>{t.title}</Link></li>)}</ul>
            </section>
          ))}
        </details>
      )
    })}</div>
    <p className="dt-note pl-foot">Tasks tick themselves when you finish them on their own page. The plan is kept in this browser.</p>
  </>
}

/** The week that matters now, for the dashboard. */
export function PlanCard({ now }) {
  const nav = useNavigate()
  const isDone = useDone()
  const [plan] = useState(readPlan)
  const weeks = useMemo(() => (plan ? weeksOf(plan) : []), [plan])
  const today = toDate(ymd(now))
  const all = weeks.flatMap(w => w.tasks), open = all.filter(t => !isDone(t))
  const w = weeks.find(x => today <= x.to)
  // Older open tasks come first, then this week's
  const due = w ? weeks.slice(0, w.n).flatMap(x => x.tasks).filter(t => !isDone(t)) : open
  return (
    <section className="dbx-card dt-glass pl-card" aria-labelledby="h-plan">
      <div className="dbx-card-h"><h2 id="h-plan">{plan ? 'This week' : 'Study plan'}</h2>{plan && w && <span>Week {w.n} of {weeks.length}</span>}</div>
      {!plan ? <><p>Choose a goal and the hours you have. You get a list for every week.</p><div className="dt-acts"><button type="button" className="cr-go" onClick={() => nav('/planner')}>Make a plan</button></div></>
        : !open.length ? <p>Every task of your plan is done. Time for a new goal.</p>
          : due.length ? <ul>{due.slice(0, 4).map(t => <li key={t.id}><Link to={t.to}>{t.title}</Link><small>{t.group}</small></li>)}</ul>
            : <p>Everything for this week is done. You can start on next week.</p>}
      {plan && <button type="button" className="dbx-link" onClick={() => nav('/planner')}>{due.length > 4 ? `${due.length - 4} more, open the plan` : 'Open the plan'} →</button>}
    </section>
  )
}

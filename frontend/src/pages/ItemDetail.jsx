import { lazy, Suspense } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { CATALOG, NAV } from '../catalog.data'
import { COURSES } from '../courses.data'
import { STEPS, RELATED } from '../details.data'
import { PRACTICE } from '../practice.data'
import TopNav from '../TopNav'
import { hasPackage } from '../projectPackage'
import { openPlayground } from '../components/playground/playground'
import StepList from './StepList'
import Missing from './Missing'
import './Courses.css'
import './Catalog.css'
import './Detail.css'

const ProjectPackage = lazy(() => import('./ProjectPackage'))

// What the list on each kind of page is called, and its buttons
const LIST = {
  'Question bank': { h: 'Questions', mark: 'Got it', done: 'Practised', unit: 'questions practised' },
  'Coding practice': { h: 'Problems', mark: 'Mark solved', done: 'Solved', unit: 'problems solved' },
  'Mock round': { h: 'How the round runs', mark: 'Mark done', done: 'Done', unit: 'parts done' },
  projects: { h: 'Build it yourself, step by step', mark: 'Mark done', done: 'Done', unit: 'milestones done' },
  internships: { h: 'Readiness checklist', mark: 'Mark ready', done: 'Ready', unit: 'ready' },
}

/** Detail page for one Interview prep, Projects or Internships item: /:kind/:id */
export default function ItemDetail({ kind }) {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { steps, toggle, pct } = useProgress()

  const cfg = CATALOG[kind]
  const c = cfg.items.find(x => x.id === id)
  const back = '/' + kind
  if (!c) return <Missing what="page" back={back} />

  const items = (STEPS[c.id] || []).map((x, k) => PRACTICE[c.id]?.[k] ? { ...x, code: PRACTICE[c.id][k] } : x)
  const key = itemKey(kind, c.id)
  const done = user ? steps(key) : []
  const p = user ? pct(key, items.length) : 0
  const list = LIST[kind === 'interview' ? c.tag : kind]
  const section = NAV.find(([, path]) => path === back)[0]
  const coding = c.tag === 'Coding practice' || c.id === 'i-mock-rtl'
  const rel = RELATED[c.id]

  return (
    <div className="cr">
      <TopNav active={back} />
      <main className="dt">
        <button type="button" className="dt-back" onClick={() => nav(back)}>&larr; {section}</button>

        <header className="dt-hero dt-glass" data-tilt="subtle">
          <div className="cr-top">
            <div className="cr-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={cfg.icon} /></svg></div>
            <span className="cr-tag">{c.tag}</span>
          </div>
          <h1>{c.title}</h1>
          <p>{c.blurb}</p>
          <div className="cr-skills">{c.skills.map(k => <span key={k}>{k}</span>)}</div>
          <div className="cr-meta">{c.meta.map(m => <span key={m}>{m}</span>)}</div>
          <div className="dt-prog">
            {user ? (
              <>
                <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>
                <span>{done.length} of {items.length} {list.unit}</span>
                {coding && <button type="button" className="cr-go" onClick={() => openPlayground()}>Open the playground</button>}
              </>
            ) : (
              <p className="dt-note"><button type="button" onClick={() => nav('/login', { state: { from: `/${kind}/` + c.id } })}>Log in</button> to save your progress here.</p>
            )}
          </div>
        </header>

        {kind === 'interview' && c.tag === 'Question bank' && (
          <p className="dt-note" style={{ marginTop: 18 }}>Answer each question out loud or on paper first, then open the model answer to check yourself.</p>
        )}

        {kind === 'projects' && hasPackage(c.id) && <Suspense fallback={null}><ProjectPackage id={c.id} title={c.title} /></Suspense>}

        {PRACTICE[c.id] && <p className="dt-note" style={{ marginTop: 18 }}>Solve it here opens an empty module and a testbench that prints PASS when your answer is right. Try before you open the solution. <button type="button" onClick={() => nav('/practice')}>More problems in RTL practice</button></p>}

        <h2 className="dt-h2">{list.h}</h2>
        <StepList noteKey={key} items={items} done={done} onToggle={user ? k => toggle(key, k) : null} markLabel={list.mark} doneLabel={list.done} />

        {rel && (
          <>
            <h2 className="dt-h2">Get ready with</h2>
            <div className="dt-rel">
              {rel.courses.map(cid => {
                const co = COURSES.find(x => x.id === cid)
                return co && <button key={cid} type="button" className="dt-link dt-glass" data-tilt onClick={() => nav(`/courses/${cid}`)}><small>Course</small><b>{co.title}</b></button>
              })}
              {rel.projects.map(pid => {
                const pr = CATALOG.projects.items.find(x => x.id === pid)
                return pr && <button key={pid} type="button" className="dt-link dt-glass" data-tilt onClick={() => nav(`/projects/${pid}`)}><small>Project</small><b>{pr.title}</b></button>
              })}
            </div>
            {user && p === 100 && <p className="dt-note" style={{ marginTop: 18 }}>You have ticked every item on this checklist. Make sure your project write-ups are linked on your resume before you apply.</p>}
          </>
        )}
      </main>
    </div>
  )
}

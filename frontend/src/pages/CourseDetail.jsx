import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import { isLocked } from '../billing'
import { useProgress, itemKey } from '../ProgressContext'
import { STAGES, COURSES } from '../courses.data'
import { MODULES } from '../details.data'
import { loadLessons } from '../lessons'
import { openPlayground } from '../components/playground/playground'
import { COURSE_VIDEOS } from '../courseVideos.data'
import TopNav from '../TopNav'
import CourseVideos from './CourseVideos'
import StepList from './StepList'
import CourseCertificate from './CourseCertificate'
import Missing from './Missing'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Pro.css'

// Lesson text of a Pro course, which only the server has. null until it arrives.
function useProModules(id, wanted, preview) {
  const [got, setGot] = useState({})
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!wanted && !preview) return
    let live = true
    api(`/pro/courses/${id}${wanted ? '' : '/preview'}`).then(mods => { if (live) setGot({ id, mods }) }).catch(e => { if (live) setGot({ id, error: e.message }) })
    return () => { live = false }
  }, [id, wanted, preview, tries])
  const mine = got.id === id ? got : {}
  return { mods: wanted ? mine.mods : null, free: preview ? mine.mods : null, error: mine.error, retry: () => { setGot({}); setTries(n => n + 1) } }
}

// Full notes of a free course, loaded with its page.
function useLessons(id) {
  const [got, setGot] = useState({})
  useEffect(() => {
    let live = true
    loadLessons(id).then(notes => { if (live) setGot({ id, notes }) }).catch(() => {})
    return () => { live = false }
  }, [id])
  return got.id === id ? got.notes : {}
}

export default function CourseDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { steps, toggle, pct } = useProgress()

  const i = COURSES.findIndex(c => c.id === id)
  const c = COURSES[i]
  const locked = !!c && isLocked(c, user)
  const pro = useProModules(id, !!c?.pro && !locked, locked)
  const notes = useLessons(id)
  if (!c) return <Missing what="course" back="/courses" />

  const mods = (pro.mods || MODULES[c.id] || []).map((m, k) => m.n || m.locked ? m : { ...m, n: notes[m.t] || pro.free?.[k]?.n })
  const waiting = c.pro && !locked && !pro.mods
  const key = itemKey('courses', c.id)
  const done = user ? steps(key) : []
  const p = user ? pct(key, mods.length) : 0
  const si = STAGES.findIndex(s => s.id === c.stage)
  const stage = STAGES[si]
  const prev = COURSES[i - 1], next = COURSES[i + 1]
  const nextUp = mods.findIndex((m, k) => !done.includes(k) && !m.locked)

  return (
    <div className="cr">
      <TopNav active="/courses" />
      <main className="dt">
        <button type="button" className="dt-back" onClick={() => nav('/courses')}>&larr; All courses</button>

        <header className="dt-hero dt-glass" data-tilt="subtle">
          <div className="cr-top">
            <div className="cr-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={stage.icon} /></svg></div>
            <span className="cr-tag">Stage {si + 1} · {stage.label}</span>
            {c.pro && <span className="pro-tag">Pro</span>}
          </div>
          <h1>{c.title}</h1>
          <p>{c.blurb}</p>
          <div className="cr-skills">{c.skills.map(k => <span key={k}>{k}</span>)}</div>
          <div className="cr-meta"><span>{c.level}</span><span>{mods.length} modules</span><span>{c.hours} hours</span></div>
          <div className="dt-prog">
            {user ? (
              <>
                <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>
                <span>{p === 100 ? 'Course completed' : `${done.length} of ${mods.length} modules done`}</span>
                {nextUp >= 0 && <button type="button" className="cr-go" onClick={() => document.getElementById('m' + nextUp)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{done.length ? 'Continue' : 'Start'}: module {nextUp + 1}</button>}
              </>
            ) : (
              <p className="dt-note"><button type="button" onClick={() => nav('/login', { state: { from: '/courses/' + c.id } })}>Log in</button> to track your progress through this course.</p>
            )}
          </div>
        </header>

        {user && p === 100 && <CourseCertificate user={user} course={c} />}

        <CourseVideos videos={COURSE_VIDEOS[c.id]} />

        {locked && (
          <section className="pro-lock dt-glass" aria-label="Pro course">
            <div><b>This is a Pro course</b><p>The first module is free. Get Pro to open the other {mods.length - 1}, along with every other Pro course.</p></div>
            <button type="button" className="cr-go" onClick={() => nav('/pro')}>See Pro</button>
          </section>
        )}

        <h2 className="dt-h2">Modules</h2>
        {waiting ? <p className="dt-note" role="status">{pro.error ? <>{pro.error} <button type="button" onClick={pro.retry}>Try again</button></> : 'Loading lessons…'}</p> : <StepList noteKey={key} onLocked={() => nav('/pro')} idPrefix="m" items={mods} done={done} onToggle={user ? k => toggle(key, k) : null} markLabel="Mark complete" doneLabel="Completed" answerLabel="key points"
          extra={c.stage === 'rtl' || c.id === 'rtl-practice' ? () => <button type="button" className="dt-btn" onClick={() => openPlayground()}>Open playground</button> : null} />}

        <p className="dt-note" style={{ marginTop: 18 }}>{stage.desc}</p>

        <div className="dt-pager">
          {prev && <button type="button" className="dt-link dt-glass" data-tilt onClick={() => nav(`/courses/${prev.id}`)}><small>&larr; Previous</small><b>{prev.title}</b></button>}
          {next && <button type="button" className="dt-link dt-glass dt-next" data-tilt onClick={() => nav(`/courses/${next.id}`)}><small>Next &rarr;</small><b>{next.title}</b></button>}
        </div>
      </main>
    </div>
  )
}

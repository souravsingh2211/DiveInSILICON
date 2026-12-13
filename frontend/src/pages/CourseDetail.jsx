import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { STAGES, COURSES } from '../courses.data'
import { MODULES } from '../details.data'
import { COURSE_VIDEOS } from '../courseVideos.data'
import TopNav from '../TopNav'
import CourseVideos from './CourseVideos'
import StepList from './StepList'
import CourseCertificate from './CourseCertificate'
import Missing from './Missing'
import './Courses.css'
import './Catalog.css'
import './Detail.css'

export default function CourseDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { steps, toggle, pct } = useProgress()

  const i = COURSES.findIndex(c => c.id === id)
  const c = COURSES[i]
  if (!c) return <Missing what="course" back="/courses" />

  const mods = MODULES[c.id] || []
  const key = itemKey('courses', c.id)
  const done = user ? steps(key) : []
  const p = user ? pct(key, mods.length) : 0
  const si = STAGES.findIndex(s => s.id === c.stage)
  const stage = STAGES[si]
  const prev = COURSES[i - 1], next = COURSES[i + 1]
  const nextUp = mods.findIndex((_, k) => !done.includes(k))

  return (
    <div className="cr">
      <TopNav active="/courses" />
      <main className="dt">
        <button type="button" className="dt-back" onClick={() => nav('/courses')}>&larr; All courses</button>

        <header className="dt-hero dt-glass" data-tilt="subtle">
          <div className="cr-top">
            <div className="cr-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={stage.icon} /></svg></div>
            <span className="cr-tag">Stage {si + 1} · {stage.label}</span>
          </div>
          <h1>{c.title}</h1>
          <p>{c.blurb}</p>
          <div className="cr-skills">{c.skills.map(k => <span key={k}>{k}</span>)}</div>
          <div className="cr-meta"><span>{c.level}</span><span>{mods.length} modules</span><span>{c.lessons} lessons</span><span>{c.hours} hours</span></div>
          <div className="dt-prog">
            {user ? (
              <>
                <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>
                <span>{p === 100 ? 'Course completed' : `${done.length} of ${mods.length} modules done`}</span>
                {nextUp >= 0 && <button type="button" className="cr-go" onClick={() => document.getElementById('m' + nextUp)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{done.length ? 'Continue' : 'Start'}: module {nextUp + 1}</button>}
              </>
            ) : (
              <p className="dt-note"><button type="button" onClick={() => nav('/login')}>Log in</button> to track your progress through this course.</p>
            )}
          </div>
        </header>

        {user && p === 100 && <CourseCertificate user={user} course={c} />}

        <CourseVideos videos={COURSE_VIDEOS[c.id]} />

        <h2 className="dt-h2">Modules</h2>
        <StepList idPrefix="m" items={mods} done={done} onToggle={user ? k => toggle(key, k) : null} markLabel="Mark complete" doneLabel="Completed"
          extra={c.stage === 'rtl' || c.id === 'rtl-practice' ? () => <button type="button" className="dt-btn" onClick={() => nav('/playground')}>Try it in the Playground</button> : null} />

        <p className="dt-note" style={{ marginTop: 18 }}>{stage.desc}</p>

        <div className="dt-pager">
          {prev && <button type="button" className="dt-link dt-glass" data-tilt onClick={() => nav(`/courses/${prev.id}`)}><small>&larr; Previous</small><b>{prev.title}</b></button>}
          {next && <button type="button" className="dt-link dt-glass dt-next" data-tilt onClick={() => nav(`/courses/${next.id}`)}><small>Next &rarr;</small><b>{next.title}</b></button>}
        </div>
      </main>
    </div>
  )
}

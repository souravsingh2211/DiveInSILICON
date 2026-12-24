import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { STAGES, COURSES } from '../courses.data'
import { MODULES } from '../details.data'
import { CATALOG } from '../catalog.data'
import TopNav from '../TopNav'
import './Courses.css'
import './Pro.css'
import './Roadmap.css'

const PATHS = [
  { id: 'all', label: 'Complete VLSI', description: 'Full journey through every course and lesson topic, in a beginner-friendly order.' },
  { id: 'rtl', label: 'RTL Design', description: 'Build digital and RTL foundations, then practise design, synthesis, timing, and interviews.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'advanced-rtl', 'sv-verification', 'synthesis', 'sta', 'rtl-practice', 'vlsi-interview'] },
  { id: 'verification', label: 'Verification', description: 'Learn enough RTL to understand the DUT, then build up from testbenches to reusable UVM.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'advanced-rtl', 'sv-verification', 'uvm', 'synthesis', 'sta', 'vlsi-interview'] },
  { id: 'physical', label: 'Physical Design', description: 'Connect digital foundations and constraints to timing, implementation, low power, and test.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'synthesis', 'sta', 'pd-flow', 'low-power', 'dft', 'vlsi-interview'] },
  { id: 'analog', label: 'Analog + DFT', description: 'Start with device and circuit fundamentals, then follow the analog and test-design topics.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'synthesis', 'sta', 'dft', 'analog-ic', 'vlsi-interview'] },
]

const ROADMAP = [
  { stage: 'foundations', courseIds: ['cmos-basics', 'digital-for-vlsi'], goal: 'Understand the devices and logic that every digital design is built from.', practice: 'Draw a CMOS inverter, simplify a Boolean expression, and sketch a small FSM.', projects: [] },
  { stage: 'rtl', courseIds: ['verilog-zero', 'advanced-rtl'], goal: 'Turn a design idea into synthesizable RTL, then learn the patterns used in larger blocks.', practice: 'Write and simulate a counter or mux first; then build an FSM, FIFO, or UART.', projects: ['p-alu', 'p-traffic', 'p-uart', 'p-fifo'] },
  { stage: 'verification', courseIds: ['sv-verification', 'uvm'], goal: 'Check behaviour against a specification, from a small self-checking testbench to a reusable environment.', practice: 'Create a scoreboard, add assertions, exercise corner cases, and review functional coverage.', projects: ['p-fifo', 'p-axi'] },
  { stage: 'synthesis', courseIds: ['synthesis', 'sta'], goal: 'Understand how RTL maps to cells and how timing constraints are checked across paths.', practice: 'Write a basic clock constraint, read a critical-path report, and explain one setup and one hold fix.', projects: ['p-fir'] },
  { stage: 'pd', courseIds: ['pd-flow', 'low-power'], goal: 'Follow the netlist through floorplanning, placement, clocks, routing, signoff, and power intent.', practice: 'For each implementation step, note its input, output, and the report or check that says it passed.', projects: [] },
  { stage: 'dft', courseIds: ['dft'], goal: 'Learn how scan, ATPG, memory test, and boundary scan make manufactured chips testable.', practice: 'Trace one stuck-at fault: activate it, propagate its effect, and observe it at a scan output.', projects: [] },
  { stage: 'analog', courseIds: ['analog-ic'], goal: 'Build a separate circuit-design foundation around biasing, gain, feedback, and layout matching.', practice: 'Compare common-source, common-gate, and source-follower stages; explain gain and bandwidth trade-offs.', projects: [] },
  { stage: 'career', courseIds: ['rtl-practice', 'vlsi-interview'], goal: 'Use timed problems and interview practice to turn the course knowledge into confident explanations.', practice: 'Solve a problem without notes, test it, then explain assumptions, corner cases, and trade-offs aloud.', projects: ['p-alu', 'p-uart', 'p-fifo'] },
]

export default function Roadmap() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { steps, pct } = useProgress()
  const [pathId, setPathId] = useState('all')
  const path = PATHS.find(item => item.id === pathId) || PATHS[0]
  const allowed = useMemo(() => path.courses ? new Set(path.courses) : null, [path])

  const phases = useMemo(() => ROADMAP.map(phase => {
    const stage = STAGES.find(item => item.id === phase.stage)
    const courses = phase.courseIds.map(id => COURSES.find(course => course.id === id)).filter(course => course && (!allowed || allowed.has(course.id)))
    const projects = phase.projects.map(id => CATALOG.projects.items.find(project => project.id === id)).filter(Boolean)
    return { ...phase, stage, courses, projects }
  }).filter(phase => phase.courses.length), [allowed])

  const visibleCourses = phases.flatMap(phase => phase.courses)
  const totalTopics = visibleCourses.reduce((sum, course) => sum + (MODULES[course.id] || []).length, 0)
  const totalHours = visibleCourses.reduce((sum, course) => sum + course.hours, 0)
  const finishedTopics = user ? visibleCourses.reduce((sum, course) => {
    const key = itemKey('courses', course.id)
    const count = (MODULES[course.id] || []).length
    return sum + steps(key).filter(index => index < count).length
  }, 0) : 0
  const progress = user && totalTopics ? Math.round(finishedTopics * 100 / totalTopics) : 0

  return (
    <div className="cr rm-page">
      <TopNav active="/roadmap" />
      <main>
        <header className="rm-hero">
          <div className="rm-eyebrow"><span /> YOUR VLSI STUDY PLAN</div>
          <h1>Know what to learn <em>next.</em></h1>
          <p>Follow the topics in order, see how the courses connect, and switch to a role-focused path whenever you need it.</p>

          <div className="rm-stats">
            <span><b>{visibleCourses.length}</b> courses</span>
            <span><b>{totalTopics}</b> lesson topics</span>
            <span><b>{totalHours}</b> estimated hours</span>
            {user && <span><b>{progress}%</b> completed</span>}
          </div>
          {user && <div className="rm-progress" role="progressbar" aria-label="Roadmap progress" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${progress}%` }} /></div>}
        </header>

        <section className="rm-how" aria-labelledby="rm-how-title">
          <div className="rm-how-title">
            <span className="rm-kicker">A SIMPLE ROUTINE</span>
            <h2 id="rm-how-title">How to study each topic</h2>
            <p>One lesson at a time. Keep the loop simple and build confidence as you go.</p>
          </div>
          <ol className="rm-routine">
            <li data-tilt><span>01</span><b>Learn</b><p>Read the module explanation in order. Note any terms or formulas you want to revisit.</p></li>
            <li data-tilt><span>02</span><b>Try it</b><p>Attempt the hidden self-check before opening the answer. Write or draw your reasoning.</p></li>
            <li data-tilt><span>03</span><b>Build</b><p>Use the Playground for RTL topics, then try the linked project when the stage recommends one.</p></li>
          </ol>
        </section>

        <section className="rm-paths" aria-label="Choose a learning path">
          <div className="rm-path-top">
            <div><span className="rm-kicker">PICK YOUR DESTINATION</span><h2>Choose a roadmap</h2></div>
            <span className="rm-path-count">{visibleCourses.length} courses · {totalTopics} topics</span>
          </div>
          <div className="rm-tabs" role="group" aria-label="Learning paths">
            {PATHS.map(item => <button key={item.id} type="button" aria-pressed={pathId === item.id} className={pathId === item.id ? 'rm-tab rm-active' : 'rm-tab'} onClick={() => setPathId(item.id)}>{item.label}</button>)}
          </div>
          <p className="rm-path-desc">{path.description}</p>
        </section>

        <section className="rm-timeline" aria-label={`${path.label} course sequence`}>
          {phases.map((phase, phaseIndex) => (
            <article className="rm-phase" key={phase.stage.id}>
              <div className="rm-rail" aria-hidden="true"><span>{String(phaseIndex + 1).padStart(2, '0')}</span><i /></div>
              <div className="rm-phase-body">
                <div className="rm-phase-heading">
                  <span className="rm-phase-tag">{phase.stage.label}</span>
                  <h2>{phase.goal}</h2>
                  <p>{phase.practice}</p>
                </div>
                <div className="rm-course-list">
                  {phase.courses.map((course, courseIndex) => {
                    const modules = MODULES[course.id] || []
                    const done = user ? steps(itemKey('courses', course.id)) : []
                    const coursePct = user ? pct(itemKey('courses', course.id), modules.length) : 0
                    const stageIndex = STAGES.findIndex(item => item.id === course.stage)
                    return (
                      <article className="rm-course" data-tilt key={course.id}>
                        <div className="rm-course-head">
                          <div className="rm-course-number">{phaseIndex + 1}.{courseIndex + 1}</div>
                          <div className="rm-course-copy">
                            <div className="rm-course-meta"><span>Stage {stageIndex + 1}</span><span>{course.level}</span><span>{modules.length} topics</span>{course.pro && <span>Pro</span>}</div>
                            <h3>{course.title}</h3>
                            <p>{course.blurb}</p>
                          </div>
                          <div className="rm-course-action">
                            {user && <span className="rm-course-pct">{coursePct}%</span>}
                            <button type="button" className="rm-open" onClick={() => nav(`/courses/${course.id}`)}>Open course <span aria-hidden="true">↗</span></button>
                          </div>
                        </div>
                        {user && <div className="rm-course-bar" role="progressbar" aria-label={`${course.title} progress`} aria-valuenow={coursePct} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${coursePct}%` }} /></div>}
                        <details className="rm-syllabus">
                          <summary><span>View the lesson order</span><b>{modules.length} topics</b></summary>
                          <ol>{modules.map((module, moduleIndex) => <li key={`${course.id}-${moduleIndex}`} className={done.includes(moduleIndex) ? 'rm-topic rm-topic-done' : 'rm-topic'}>
                            <span className="rm-topic-num">{String(moduleIndex + 1).padStart(2, '0')}</span>
                            <span>{module.t}</span>
                            {done.includes(moduleIndex) && <span className="rm-topic-check" aria-label="Completed">✓</span>}
                          </li>)}</ol>
                        </details>
                      </article>
                    )
                  })}
                </div>
                {phase.projects.length > 0 && <div className="rm-build"><span>PUT IT INTO PRACTICE</span><div>{phase.projects.map(project => <button type="button" key={project.id} onClick={() => nav(`/projects/${project.id}`)}>{project.title} <b>↗</b></button>)}</div></div>}
              </div>
            </article>
          ))}
        </section>
        <footer className="rm-end"><span className="rm-kicker">KEEP GOING</span><h2>Ready for the next lesson?</h2><p>Open the courses page to start a module, or jump into the Playground when you want to try RTL.</p><div><button type="button" className="cr-go" onClick={() => nav('/courses')}>Browse all courses <span aria-hidden="true">→</span></button><button type="button" className="rm-secondary" onClick={() => nav('/playground')}>Open Playground <span aria-hidden="true">↗</span></button></div></footer>
      </main>
    </div>
  )
}

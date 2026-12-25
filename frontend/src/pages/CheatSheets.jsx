import { Link, useNavigate, useParams } from 'react-router-dom'
import { SHEETS } from '../sheets/sheets.data'
import { COURSES } from '../courses.data'
import CodeBlock from '../components/CodeBlock'
import TopNav from '../TopNav'
import Missing from './Missing'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Info.css'
import './Tools.css'
import './Print.css'
import './CheatSheets.css'

export default function CheatSheets() {
  const nav = useNavigate()
  const { id } = useParams()
  const s = id ? SHEETS.find(x => x.id === id) : SHEETS[0]
  if (!s) return <Missing what="cheat sheet" back="/cheatsheets" label="All cheat sheets" active="/practice" />
  const course = COURSES.find(c => c.id === s.course)
  return (
    <div className="cr">
      <TopNav active="/practice" />
      <main className="dt tl-page ch">
        <div className="no-print">
          <button type="button" className="dt-back" onClick={() => nav('/practice')}>&larr; Practice</button>
          <h1>Cheat sheets</h1>
          <p className="in-lead">Short reminders for revision, or for the wall next to your desk.</p>
          <nav className="cr-chips ch-tabs" aria-label="Cheat sheets">{SHEETS.map(x => <Link key={x.id} to={`/cheatsheets/${x.id}`} replace className={'cr-chip' + (x === s ? ' cr-on' : '')} aria-current={x === s ? 'page' : undefined}>{x.title}</Link>)}</nav>
          <div className="ch-head"><p>{s.about}</p><div className="dt-acts">{course && <button type="button" className="dt-btn" onClick={() => nav(`/courses/${course.id}`)}>Course: {course.title}</button>}<button type="button" className="dt-btn" onClick={() => window.print()}>Print or save as PDF</button></div></div>
        </div>
        <article className="ch-sheet print-me" aria-label={s.title}>
          <h2 className="ch-print">{s.title} <small>DiveInSILICON</small></h2>
          {s.blocks.map(b => (
            <section key={b.h} className="dt-glass">
              <h3>{b.h}</h3>
              {b.code && <CodeBlock code={b.code} lang={/^\s*(create_|set |set_|puts)/m.test(b.code) ? 'tcl' : s.id === 'linux' ? 'shell' : 'verilog'} plain />}
              {b.rows && <dl>{b.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {b.list && <ul>{b.list.map(x => <li key={x}>{x}</li>)}</ul>}
            </section>
          ))}
        </article>
      </main>
    </div>
  )
}

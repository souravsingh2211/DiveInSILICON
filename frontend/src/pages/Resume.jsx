import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { COURSES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { MODULES, STEPS } from '../details.data'
import { BLANK, EXAMPLE, PROJECT_TEXT, blankRow, isBlank, lines, readResume, review, writeResume } from '../resume/resume'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'
import './Tools.css'
import './Print.css'
import './Resume.css'

const PAGE = 297 / 210      // A4, height by width

function Field({ label, value, onChange, area, hint, ...rest }) {
  const Tag = area ? 'textarea' : 'input'
  return <label><span>{label}{hint && <small> {hint}</small>}</span><Tag value={value} onChange={e => onChange(e.target.value)} {...(area ? { rows: area } : { type: 'text' })} {...rest} /></label>
}

export default function Resume() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { pct } = useProgress()
  const [r, setR] = useState(() => readResume() || BLANK)
  const [kept, setKept] = useState(true)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const save = () => setKept(writeResume(isBlank(r) ? null : r))
    const t = setTimeout(save, 400)
    window.addEventListener('pagehide', save)
    return () => { clearTimeout(t); window.removeEventListener('pagehide', save); save() }
  }, [r])

  const set = part => setR(x => ({ ...x, ...part }))
  const row = (kind, i, part) => setR(x => ({ ...x, [kind]: x[kind].map((o, k) => (k === i ? { ...o, ...part } : o)) }))
  const add = (kind, value) => setR(x => ({ ...x, [kind]: [...x[kind], { ...blankRow(kind), ...value }] }))
  const drop = (kind, i) => setR(x => ({ ...x, [kind]: x[kind].filter((_, k) => k !== i) }))
  const move = (kind, i) => setR(x => { const a = [...x[kind]]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; return { ...x, [kind]: a } })

  // Finished here and not on the resume yet
  const projects = CATALOG.projects.items.filter(p => user && pct(itemKey('projects', p.id), STEPS[p.id].length) === 100 && !r.projects.some(x => x.title === p.title))
  const courses = COURSES.filter(c => user && pct(itemKey('courses', c.id), MODULES[c.id].length) === 100 && !r.certs.includes(c.title))

  const paper = useRef(null)
  const [pages, setPages] = useState(1)
  useLayoutEffect(() => {
    const el = paper.current
    const measure = () => setPages(Math.max(1, Math.ceil((el.firstChild.offsetHeight + 2 * parseFloat(getComputedStyle(el).paddingTop) - 2) / (el.offsetWidth * PAGE))))
    const watch = new ResizeObserver(measure)
    watch.observe(el); watch.observe(el.firstChild)
    return () => watch.disconnect()
  }, [])
  const checks = useMemo(() => review(r, pages), [r, pages])
  const good = checks.filter(c => c[0] === 'ok').length
  const blank = isBlank(r)

  const print = () => {
    const old = document.title
    document.title = `${(r.name.trim() || 'My').replace(/\s+/g, '_')}_Resume`       // browsers use the title as the file name
    window.addEventListener('afterprint', () => { document.title = old }, { once: true })
    window.print()
  }
  const rows = (kind, title, name, fields) => (
    <fieldset className="rs-group"><legend>{title}</legend>
      {r[kind].map((x, i) => (
        <div key={i} className="rs-row">
          <div className="tl-in">{fields.map(([k, label, opt]) => <Field key={k} label={label} value={x[k]} onChange={v => row(kind, i, { [k]: v })} {...opt} />)}</div>
          <div className="dt-acts">{i > 0 && <button type="button" className="dt-btn" aria-label={`Move ${name} ${i + 1} up`} onClick={() => move(kind, i)}>Move up</button>}<button type="button" className="dt-btn" aria-label={`Remove ${name} ${i + 1}`} onClick={() => drop(kind, i)}>Remove</button></div>
        </div>
      ))}
      <button type="button" className="dt-btn" onClick={() => add(kind)}>Add {name}</button>
    </fieldset>
  )
  const POINTS = { area: 4, hint: 'one point per line', placeholder: 'Designed …\nVerified …' }

  return (
    <div className="cr">
      <TopNav active="/internships" />
      <main className="dt tl-page rs">
        <div className="no-print">
          <button type="button" className="dt-back" onClick={() => nav('/internships')}>&larr; Internships</button>
          <h1>Resume builder</h1>
          <p className="in-lead">A plain, one-page resume that recruiters and their software can read. It is kept only in this browser and never sent to us.</p>
          <div className="in-acts">
            <button type="button" className="cr-go" disabled={blank} onClick={print}>Save as PDF</button>
            {blank ? <button type="button" className="cr-pill" onClick={() => setR(EXAMPLE)}>Start from an example</button>
              : <button type="button" className="cr-pill" onClick={() => { if (window.confirm('Clear the whole resume? This cannot be undone.')) setR(BLANK) }}>Clear</button>}
          </div>
          {!blank && <p className="dt-note rs-tip">In the print window, choose “Save as PDF” and switch off headers and footers.</p>}
          {!kept && <p className="lb-said" role="alert">This browser does not allow saving. Your resume will be gone when you close the page.</p>}
        </div>
        <div className="rs-two">
          <form className="tl dt-glass no-print" onSubmit={e => e.preventDefault()}>
            {(projects.length > 0 || courses.length > 0) && <div className="rs-from">
              <b>Finished on DiveInSILICON</b>
              <div className="dt-acts">
                {projects.map(p => <button key={p.id} type="button" className="dt-btn" onClick={() => add('projects', { title: p.title, tools: PROJECT_TEXT[p.id]?.[0] || '', points: PROJECT_TEXT[p.id]?.[1] || '' })}>+ {p.title}</button>)}
                {courses.map(c => <button key={c.id} type="button" className="dt-btn" onClick={() => set({ certs: [r.certs.trim(), `${c.title}, DiveInSILICON`].filter(Boolean).join('\n') })}>+ {c.title}</button>)}
              </div>
            </div>}
            <fieldset className="rs-group"><legend>About you</legend>
              <div className="tl-in">
                <Field label="Full name" value={r.name} autoComplete="name" onChange={v => set({ name: v })} />
                <Field label="Role you want" value={r.headline} placeholder="RTL design intern" onChange={v => set({ headline: v })} />
                <Field label="Email" value={r.email} inputMode="email" autoComplete="email" onChange={v => set({ email: v })} />
                <Field label="Phone" value={r.phone} inputMode="tel" autoComplete="tel" onChange={v => set({ phone: v })} />
                <Field label="City" value={r.place} onChange={v => set({ place: v })} />
                <Field label="Links" hint="one per line" area={2} value={r.links} placeholder="github.com/you" onChange={v => set({ links: v })} />
              </div>
              {user && !r.name && !r.email && <button type="button" className="dt-btn" onClick={() => set({ name: user.name, email: user.email })}>Use my account name and email</button>}
              <div className="tl-in rs-wide"><Field label="Summary" hint="two sentences at most" area={3} value={r.summary} placeholder="Who you are, what you have built and what you are looking for." onChange={v => set({ summary: v })} /></div>
            </fieldset>
            {rows('skills', 'Skills', 'a skill group', [['label', 'Group'], ['text', 'Skills', { placeholder: 'Verilog, SystemVerilog' }]])}
            {rows('projects', 'Projects', 'a project', [['title', 'Project'], ['tools', 'Languages and tools'], ['when', 'When'], ['points', 'What you did', POINTS]])}
            {rows('work', 'Internships and jobs', 'a job', [['title', 'Role'], ['org', 'Company'], ['when', 'When'], ['points', 'What you did', POINTS]])}
            {rows('education', 'Education', 'a degree', [['title', 'Degree'], ['org', 'College'], ['when', 'Years'], ['note', 'CGPA or marks']])}
            <fieldset className="rs-group"><legend>More</legend><div className="tl-in rs-wide">
              <Field label="Certificates" hint="one per line" area={2} value={r.certs} onChange={v => set({ certs: v })} />
              <Field label="Achievements" hint="one per line" area={2} value={r.extra} onChange={v => set({ extra: v })} />
            </div></fieldset>
          </form>

          <div className="rs-right">
            <article className="rs-paper print-me" ref={paper} aria-label="Resume preview"><div>{blank ? <p className="rs-empty">Your resume appears here while you type.</p> : <Paper r={r} />}</div></article>
            <section className="tl dt-glass no-print" aria-label="Checklist">
              <h2>{good === checks.length ? 'Ready to send' : `${good} of ${checks.length} checks passed`}</h2>
              <ul className="rs-checks">{checks.map(([state, text], i) => <li key={i} className={`is-${state}`}><span className="pl-tick" role="img" aria-label={state === 'ok' ? 'Done' : 'To do'}>{state === 'ok' && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>{text}</li>)}</ul>
              <p className="tl-note">Write only what you can explain. Interviewers pick a line from the resume and ask for the details.</p>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

function Paper({ r }) {
  const contact = [r.email, r.phone, r.place, ...lines(r.links)].map(s => s.trim()).filter(Boolean)
  const has = o => Object.values(o).some(v => v.trim())
  const jobs = (list, sub) => list.filter(has).map((p, i) => <div key={i} className="rs-item"><p className="rs-line"><span><b>{p.title}</b>{p[sub].trim() && (p.title.trim() ? ', ' : '') + p[sub]}</span><span>{p.when}</span></p>{lines(p.points).length > 0 && <ul>{lines(p.points).map((b, k) => <li key={k}>{b}</li>)}</ul>}</div>)
  const part = (title, body) => <section key={title}><h2>{title}</h2>{body}</section>
  const skills = r.skills.filter(s => s.text.trim())
  return <>
    <header><h1>{r.name || 'Your name'}</h1>{r.headline.trim() && <p className="rs-role">{r.headline}</p>}{contact.length > 0 && <p>{contact.join('  |  ')}</p>}</header>
    {r.summary.trim() && part('Summary', <p>{r.summary}</p>)}
    {skills.length > 0 && part('Skills', skills.map((s, i) => <p key={i}>{s.label.trim() && <b>{s.label}: </b>}{s.text}</p>))}
    {r.projects.some(has) && part('Projects', jobs(r.projects, 'tools'))}
    {r.work.some(has) && part('Experience', jobs(r.work, 'org'))}
    {r.education.some(has) && part('Education', r.education.filter(has).map((e, i) => <div key={i} className="rs-item"><p className="rs-line"><span><b>{e.title}</b>{e.org.trim() && (e.title.trim() ? ', ' : '') + e.org}</span><span>{e.when}</span></p>{e.note.trim() && <p>{e.note}</p>}</div>))}
    {lines(r.certs).length > 0 && part('Certificates', <ul>{lines(r.certs).map((c, i) => <li key={i}>{c}</li>)}</ul>)}
    {lines(r.extra).length > 0 && part('Achievements', <ul>{lines(r.extra).map((c, i) => <li key={i}>{c}</li>)}</ul>)}
  </>
}

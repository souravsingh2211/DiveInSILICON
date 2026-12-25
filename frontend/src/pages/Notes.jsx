import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useNotes } from '../NotesContext'
import { COURSES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { MODULES, STEPS } from '../details.data'
import { PROBLEMS } from '../practice/list'
import NoteBox from '../components/NoteBox'
import TopNav from '../TopNav'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Info.css'
import './Tools.css'
import './Notes.css'

const KIND = { course: 'Course', interview: 'Interview prep', project: 'Project', internship: 'Internship', practice: 'RTL practice' }

// 'course:uvm/2' -> where the note belongs. null when that lesson no longer exists.
function place(key) {
  const [, kind, id, n] = /^(\w+):([\w-]+)\/(\d+)$/.exec(key) || []
  if (kind === 'practice') { const p = PROBLEMS.find(x => x.n === Number(n)); return p && { kind, group: 'RTL practice', step: p.title, to: `/practice/${p.id}`, order: Number(n) } }
  if (kind === 'course') { const c = COURSES.find(x => x.id === id), m = MODULES[id]?.[n]; return c && m && { kind, group: c.title, step: m.t, to: `/courses/${id}`, order: Number(n) } }
  const item = Object.values(CATALOG).flatMap(c => c.items).find(x => x.id === id), s = STEPS[id]?.[n]
  return item && s && { kind, group: item.title, step: s.t, to: `/${kind === 'interview' ? kind : kind + 's'}/${id}`, order: Number(n) }
}

export default function Notes() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { notes, ready } = useNotes()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState('')

  const rows = useMemo(() => Object.entries(notes).map(([key, text]) => ({ key, text, ...(place(key) || { kind: 'other', group: 'Older notes', step: 'This lesson has changed', to: null, order: 0 }) }))
    .sort((a, b) => a.group.localeCompare(b.group) || a.order - b.order), [notes])
  const s = q.trim().toLowerCase()
  // The note being edited stays in the list, also when its text no longer matches or is empty
  const seen = rows.filter(r => r.key === edit || `${r.group} ${r.step} ${r.text}`.toLowerCase().includes(s))
  if (edit && !seen.some(r => r.key === edit) && place(edit)) seen.push({ key: edit, text: '', ...place(edit) })
  const groups = [...new Set(seen.map(r => r.group))]

  const download = () => {
    const names = [...new Set(rows.map(r => r.group))]
    const md = `# My DiveInSILICON notes\n\n${names.map(g => `## ${g}\n\n${rows.filter(r => r.group === g).map(r => `### ${r.step}\n\n${r.text}`).join('\n\n')}`).join('\n\n')}\n`
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }))
    Object.assign(document.createElement('a'), { href: url, download: 'diveinsilicon-notes.md' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="cr">
      <TopNav active={null} />
      <main className="dt tl-page nt">
        <button type="button" className="dt-back" onClick={() => nav(user ? '/dashboard' : '/courses')}>&larr; {user ? 'Dashboard' : 'Courses'}</button>
        <h1>My notes</h1>
        <p className="in-lead">Everything you wrote next to a lesson, question or problem, in one place.</p>
        {rows.length > 0 && <div className="gl-bar">
          <label className="cr-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg><input type="search" placeholder="Search your notes" aria-label="Search your notes" value={q} onChange={e => setQ(e.target.value)} /></label>
          <button type="button" className="cr-pill" onClick={download}>Download as a file</button>
        </div>}
        {!user && rows.length > 0 && <p className="dt-note"><button type="button" onClick={() => nav('/login', { state: { from: '/notes' } })}>Log in</button> to keep these notes with your account. Until then they are only in this browser.</p>}

        {!ready ? <p className="dt-note" role="status">Loading your notes…</p> : !rows.length && !edit ? (
          <section className="nt-none dt-glass">
            <h2>No notes yet</h2>
            <p>Open a lesson, an interview question or an RTL problem and choose “Add a note”. A formula, a mistake you made, a question for later: it will be here when you revise.</p>
            <div className="in-acts"><button type="button" className="cr-go" onClick={() => nav('/courses')}>Open a course</button><button type="button" className="cr-pill" onClick={() => nav('/practice')}>Solve a problem</button></div>
          </section>
        ) : groups.map(g => (
          <section key={g} aria-label={g}>
            <h2 className="dt-h2">{g}</h2>
            <ul className="nt-list">{seen.filter(r => r.group === g).map(r => (
              <li key={r.key} className="dt-glass">
                <div className="nt-top"><span className="cr-tag">{KIND[r.kind] || 'Note'}</span>{r.to ? <Link to={r.to}>{r.step}</Link> : <span>{r.step}</span>}</div>
                {edit === r.key ? <NoteBox id={r.key} /> : <p>{r.text}</p>}
                <div className="dt-acts"><button type="button" className="dt-btn" onClick={() => setEdit(e => (e === r.key ? '' : r.key))}>{edit === r.key ? 'Done' : 'Edit'}</button></div>
              </li>))}</ul>
          </section>
        ))}
        {rows.length > 0 && !seen.length && <p className="cr-empty">No note contains “{q}”.</p>}
      </main>
    </div>
  )
}

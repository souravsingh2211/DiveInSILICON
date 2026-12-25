import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { PROBLEMS, XP, problem } from '../practice/list'
import { BODY } from '../practice/problems'
import { usePractice } from '../practice/usePractice'
import Wave from '../practice/Wave'
import CodeBlock from '../components/CodeBlock'
import NoteBox, { NoteButton } from '../components/NoteBox'
import { padHash } from '../components/playground/playground'
import TopNav from '../TopNav'
import Missing from './Missing'
import './Courses.css'
import './Detail.css'
import './Practice.css'

export default function PracticeProblem() {
  const { id } = useParams()
  return problem(id) ? <Problem key={id} p={problem(id)} b={BODY[id]} /> : <Missing what="problem" back="/practice" label="All problems" active="/practice" />
}

// Text with `code` in it
const rich = text => text.split('`').map((x, i) => (i % 2 ? <code key={i}>{x}</code> : x))
const tidy = s => String(s).replace(/\s+/g, ' ').trim()

// The learner's own code, one entry per problem
const draftKey = id => `dis_code_${id}`
const readDraft = id => { try { return localStorage.getItem(draftKey(id)) } catch { return null } }
const writeDraft = (id, code) => { try { if (code == null) localStorage.removeItem(draftKey(id)); else localStorage.setItem(draftKey(id), code) } catch { /* storage blocked */ } }

function Problem({ p, b }) {
  const nav = useNavigate()
  const { user } = useAuth()
  const { solved, solve, unsaved } = usePractice()
  const frame = useRef(null), result = useRef(null)
  const [hints, setHints] = useState(0)
  const [answer, setAnswer] = useState(false)
  const [note, setNote] = useState(false)
  const [run, setRun] = useState(null)       // { kind: 'pass' | 'fail' | 'compile' | 'changed' | 'silent', text }
  const done = solved.includes(p.n)

  const at = PROBLEMS.indexOf(p)
  const prev = PROBLEMS[at - 1]
  const next = PROBLEMS.slice(at + 1).find(x => !solved.includes(x.n)) || PROBLEMS[at + 1]

  const pad = design => padHash({ design, tb: b.tb, designName: 'design.v', tbName: 'testbench.v' })
  // Fixed for the life of the page: a new src would reload the editor and drop what was typed
  const src = useMemo(() => '/simulator/index.html?embed=1&practice=1#' + pad(readDraft(p.id) ?? b.starter), []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onRun = e => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.dive !== 'run') return
      const { compiled, out, design, testbench } = e.data
      writeDraft(p.id, tidy(design) === tidy(b.starter) ? null : design)
      const verdict = out.split('\n').map(s => s.trim()).filter(s => /^(PASS|FAILED)\b/.test(s)).pop() || ''
      if (!compiled) setRun({ kind: 'compile', text: 'The code does not compile yet. The console shows the line.' })
      else if (tidy(testbench) !== tidy(b.tb)) setRun({ kind: 'changed', text: 'The testbench was changed, so this run does not count. Start over restores it.' })
      else if (verdict === 'PASS') { setRun({ kind: 'pass', text: '' }); solve(p.n) }
      else if (verdict) setRun({ kind: 'fail', text: `Not right yet: ${verdict.replace(/^FAILED:?\s*/, '')}. Open the Waveform tab and look at the first time the console reports.` })
      else setRun({ kind: 'silent', text: 'The simulation ended without a result. Check for a $finish in your module.' })
      requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'nearest' }))
    }
    window.addEventListener('message', onRun)
    return () => window.removeEventListener('message', onRun)
  }, [p, b, solve])

  // Keep what has been typed, also without a run
  useEffect(() => {
    const keep = () => { const w = frame.current?.contentWindow; if (w?.diveChanged?.()) writeDraft(p.id, w.diveCode()) }
    const t = setInterval(keep, 2000)
    window.addEventListener('pagehide', keep)
    return () => { clearInterval(t); window.removeEventListener('pagehide', keep) }
  }, [p])

  const load = code => { frame.current?.contentWindow?.diveLoad?.(pad(code)); setRun(null) }
  const startOver = () => {
    if (!window.confirm('Go back to the empty starter? Your code for this problem will be removed.')) return
    writeDraft(p.id, null); load(b.starter)
  }

  return (
    <div className="cr pr-page">
      <TopNav active="/practice" />
      <main className="pr-work">
        <div className="pr-text">
          <button type="button" className="dt-back" onClick={() => nav('/practice')}>&larr; All problems</button>
          <div className="pr-meta"><span className="cr-tag">{p.topic}</span><span className={`pr-lv pr-${p.level}`}>{p.level}</span><span>{XP[p.level]} XP</span>{done && <span className="pr-done">Solved ✓</span>}</div>
          <h1>{p.title}</h1>
          <p className="pr-d">{rich(b.d)}</p>
          {b.wave && <Wave wave={b.wave} />}

          <div ref={result} aria-live="polite">
            {run && <div className={`pr-run pr-run-${run.kind}`}>
              {run.kind === 'pass' ? <>
                <b>It works. Every check passed.</b>
                <p>{user ? unsaved ? 'It could not be saved to your account yet. It is kept in this browser and sent later.' : `Problem solved, worth ${XP[p.level]} XP.` : 'Log in to save it to your account and collect XP.'} Compare your code with the model solution below.</p>
                <div className="dt-acts">
                  {next && <button type="button" className="cr-go" onClick={() => nav(`/practice/${next.id}`)}>Next: {next.title}</button>}
                  {!user && <button type="button" className="cr-pill" onClick={() => nav('/login', { state: { from: `/practice/${p.id}` } })}>Log in</button>}
                </div>
              </> : <p>{run.text}</p>}
            </div>}
          </div>

          <section className="pr-help" aria-label="Help">
            {b.hints.slice(0, hints).map((h, i) => <p key={i} className="pr-hint"><b>Hint {i + 1}</b>{rich(h)}</p>)}
            <div className="dt-acts">
              {hints < b.hints.length && <button type="button" className="dt-btn" onClick={() => setHints(n => n + 1)}>{hints ? 'Next hint' : 'Show a hint'} ({hints + 1} of {b.hints.length})</button>}
              <button type="button" className="dt-btn" aria-expanded={answer} onClick={() => setAnswer(a => !a)}>{answer ? 'Hide solution' : 'Show solution'}</button>
              <button type="button" className="dt-btn" onClick={startOver}>Start over</button>
              <NoteButton id={`practice:rtl/${p.n}`} open={note} onClick={() => setNote(o => !o)} />
            </div>
            {note && <NoteBox id={`practice:rtl/${p.n}`} />}
            {answer && <div className="pr-sol"><CodeBlock code={b.solution} lang="verilog" name="Model solution" run={() => { if (!frame.current?.contentWindow?.diveChanged?.() || window.confirm('Replace your code in the editor with the model solution?')) load(b.solution) }} /><p>{rich(b.note)}</p></div>}
          </section>

          <nav className="pr-pager" aria-label="Problems">
            {prev && <button type="button" className="dt-btn" onClick={() => nav(`/practice/${prev.id}`)}>&larr; {prev.title}</button>}
            {PROBLEMS[at + 1] && <button type="button" className="dt-btn" onClick={() => nav(`/practice/${PROBLEMS[at + 1].id}`)}>{PROBLEMS[at + 1].title} &rarr;</button>}
          </nav>
        </div>
        <section className="pr-editor dt-glass" aria-label="Code editor and simulator">
          <iframe ref={frame} src={src} title="Code editor and simulator" allow="clipboard-read; clipboard-write" />
        </section>
      </main>
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChatMarkdown from '../components/ChatMarkdown'
import CodeBlock from '../components/CodeBlock'
import NoteBox, { NoteButton } from '../components/NoteBox'
import { openPlayground, toPad } from '../components/playground/playground'

const Check = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

// Short code inside a sentence, such as `module and2(...); ... endmodule`, can be tried too.
const inlineModule = it => /`([^`]*\bmodule\s+\w+[^`]*\bendmodule\b[^`]*)`/.exec(it.a || '')?.[1] || ''
const withCode = text => text.split(/(`[^`]+`)/).map((x, i) => i % 2 ? <code key={i}>{x.slice(1, -1)}</code> : x)

/**
 * Numbered list of steps (modules, questions, milestones...) with a "done" toggle.
 *   items    - [{ t, d, a?, n? }]   a = answer, hidden until revealed; n = full lesson in markdown;
 *              code = { starter, tb, solution, note } for a coding question
 *   done     - indexes already finished
 *   onToggle - (index) => Promise; omit when the user is signed out
 *   idPrefix - gives each row an id (idPrefix + index) to scroll to
 *   onLocked - called when a locked step ({ locked: true }) is clicked
 *   extra    - (item, index) => optional extra buttons
 *   noteKey  - progress key of the item, such as course:uvm; gives each step a note
 */
export default function StepList({ idPrefix, items, done, onToggle, markLabel = 'Mark done', doneLabel = 'Done', answerLabel = 'answer', extra, onLocked, noteKey }) {
  const nav = useNavigate()
  const [open, setOpen] = useState({})
  const [read, setRead] = useState({})
  const [note, setNote] = useState({})
  const [busy, setBusy] = useState(-1)
  const [err, setErr] = useState('')

  const flip = async i => {
    setBusy(i); setErr('')
    try { await onToggle(i) } catch (e) { setErr(e.message || 'Could not save. Try again.') } finally { setBusy(-1) }
  }

  return (
    <>
      {err && <p className="db-msg db-bad" role="alert">{err}</p>}
      <ol className="dt-list">
        {items.map((it, i) => {
          const ok = done.includes(i)
          return (
            <li key={i} id={idPrefix ? idPrefix + i : undefined} className={'dt-step dt-glass' + (ok ? ' dt-done' : '') + (it.locked ? ' dt-locked' : '')} data-tilt="subtle" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
              <span className="dt-num">{ok ? <Check /> : it.locked ? <svg className="dt-key" viewBox="0 0 24 24" aria-label="Locked"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg> : i + 1}</span>
              <div className="dt-body">
                <h3>{it.t}</h3>
                <p>{it.locked ? 'This lesson is part of Pro.' : withCode(it.d)}</p>
                {it.a && open[i] && <div className="dt-ans">{withCode(it.a)}</div>}
                {!it.locked && (it.a || it.n || it.code || extra || noteKey) && (
                  <div className="dt-acts">
                    {it.code && <button type="button" className="dt-btn dt-read" onClick={() => openPlayground({ title: it.t, design: it.code.starter, tb: it.code.tb })}>Solve it here</button>}
                    {it.code && <button type="button" className="dt-btn" aria-expanded={!!read[i]} onClick={() => setRead(o => ({ ...o, [i]: !o[i] }))}>{read[i] ? 'Hide solution' : 'Show solution'}</button>}
                    {it.n && <button type="button" className="dt-btn dt-read" aria-expanded={!!read[i]} onClick={() => setRead(o => ({ ...o, [i]: !o[i] }))}>{read[i] ? 'Close lesson' : 'Read full lesson'}</button>}
                    {it.a && <button type="button" className="dt-btn" aria-expanded={!!open[i]} onClick={() => setOpen(o => ({ ...o, [i]: !o[i] }))}>{open[i] ? 'Hide ' + answerLabel : 'Show ' + answerLabel}</button>}
                    {open[i] && inlineModule(it) && <button type="button" className="dt-btn" onClick={() => openPlayground(toPad(inlineModule(it), it.t))}>Try this code</button>}
                    {extra && extra(it, i)}
                    {noteKey && <NoteButton id={`${noteKey}/${i}`} open={!!note[i]} onClick={() => setNote(o => ({ ...o, [i]: !o[i] }))} />}
                  </div>
                )}
                {noteKey && !it.locked && note[i] && <NoteBox id={`${noteKey}/${i}`} />}
                {it.code && read[i] && <div className="dt-lesson"><p>{it.code.note}</p><CodeBlock lang="verilog" code={it.code.solution.trimEnd()} run={() => openPlayground({ title: it.t, design: it.code.solution, tb: it.code.tb })} /></div>}
                {it.n && read[i] && <div className="dt-lesson"><ChatMarkdown text={it.n} title={it.t} onNavigate={nav} /></div>}
              </div>
              {it.locked && onLocked && <button type="button" className="dt-btn dt-mark" onClick={onLocked}>Unlock</button>}
              {onToggle && !it.locked && <button type="button" className={'dt-btn dt-mark' + (ok ? ' dt-on' : '')} aria-pressed={ok} disabled={busy === i} onClick={() => flip(i)}>{ok ? doneLabel : markLabel}</button>}
            </li>
          )
        })}
      </ol>
    </>
  )
}

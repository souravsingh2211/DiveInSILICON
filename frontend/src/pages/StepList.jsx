import { useState } from 'react'

const Check = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

/**
 * Numbered list of steps (modules, questions, milestones...) with a "done" toggle.
 *   items    - [{ t, d, a? }]   a = answer, hidden until revealed
 *   done     - indexes already finished
 *   onToggle - (index) => Promise; omit when the user is signed out
 *   idPrefix - gives each row an id (idPrefix + index) to scroll to
 *   extra    - (item, index) => optional extra buttons
 */
export default function StepList({ idPrefix, items, done, onToggle, markLabel = 'Mark done', doneLabel = 'Done', extra }) {
  const [open, setOpen] = useState({})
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
            <li key={i} id={idPrefix ? idPrefix + i : undefined} className={'dt-step dt-glass' + (ok ? ' dt-done' : '')} data-tilt="subtle" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
              <span className="dt-num">{ok ? <Check /> : i + 1}</span>
              <div className="dt-body">
                <h3>{it.t}</h3>
                <p>{it.d}</p>
                {it.a && open[i] && <div className="dt-ans">{it.a}</div>}
                {(it.a || extra) && (
                  <div className="dt-acts">
                    {it.a && <button type="button" className="dt-btn" aria-expanded={!!open[i]} onClick={() => setOpen(o => ({ ...o, [i]: !o[i] }))}>{open[i] ? 'Hide answer' : 'Show answer'}</button>}
                    {extra && extra(it, i)}
                  </div>
                )}
              </div>
              {onToggle && <button type="button" className={'dt-btn dt-mark' + (ok ? ' dt-on' : '')} aria-pressed={ok} disabled={busy === i} onClick={() => flip(i)}>{ok ? doneLabel : markLabel}</button>}
            </li>
          )
        })}
      </ol>
    </>
  )
}

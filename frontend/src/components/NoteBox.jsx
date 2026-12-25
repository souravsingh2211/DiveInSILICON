import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../AuthContext'
import { MAX_NOTE, useNotes } from '../NotesContext'
import './NoteBox.css'

/** The button for a step. Put it in the row of actions, and the NoteBox below that row. */
export function NoteButton({ id, open, onClick }) {
  const has = !!useNotes().notes[id]
  return <button type="button" className={'dt-btn nb-btn' + (has ? ' nb-has' : '')} aria-expanded={open} onClick={onClick}>{open ? 'Close note' : has ? 'My note' : 'Add a note'}</button>
}

/** A note that saves itself while you type. id is the item and step, such as course:uvm/2. */
export default function NoteBox({ id, focus = true }) {
  const { user } = useAuth()
  const { notes, setNote, problem, pending } = useNotes()
  const [draft, setDraft] = useState(null)       // null: show what is saved
  const latest = useRef(null)
  const field = useId()
  const text = draft ?? notes[id] ?? ''

  const flush = () => { if (latest.current !== null) { setNote(id, latest.current); latest.current = null; setDraft(null) } }
  const flushRef = useRef(flush)
  useEffect(() => { flushRef.current = flush })
  useEffect(() => {
    if (draft === null) return
    const t = setTimeout(() => flushRef.current(), 900)
    return () => clearTimeout(t)
  }, [draft])
  useEffect(() => {
    const save = () => flushRef.current()
    window.addEventListener('pagehide', save)
    return () => { window.removeEventListener('pagehide', save); save() }
  }, [])

  const state = draft !== null || (pending && !problem) ? 'Saving…' : problem ? `Kept in this browser. Not saved to your account yet: ${problem}` : !text ? 'Only you can see your notes.' : user ? 'Saved to your account.' : 'Saved in this browser. Log in to keep it with your account.'
  return (
    <div className="nb">
      <label htmlFor={field}>My note</label>
      <textarea id={field} value={text} maxLength={MAX_NOTE} rows={4} autoFocus={focus} placeholder="What do you want to remember?" onChange={e => { latest.current = e.target.value; setDraft(e.target.value) }} onBlur={flush} />
      <small role="status">{state}</small>
    </div>
  )
}

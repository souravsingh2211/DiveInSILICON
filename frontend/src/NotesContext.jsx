import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './AuthContext'

// The learner's own notes: { 'course:uvm/2': 'text' }, with the item and step numbers of ProgressContext.
// A note is written to this browser first and then sent to the account, so nothing is lost when the server is away.
const Ctx = createContext(null)
export const useNotes = () => useContext(Ctx)
export const MAX_NOTE = 4000

const STORE = 'dis_notes'     // waiting to be sent: { key: { text, by } }, by = user id, or null when written before logging in
const read = () => { try { const v = JSON.parse(localStorage.getItem(STORE)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} } }
const write = v => { try { if (Object.keys(v).length) localStorage.setItem(STORE, JSON.stringify(v)); else localStorage.removeItem(STORE) } catch { /* storage blocked */ } }
const EMPTY = {}

export function NotesProvider({ children }) {
  const { user } = useAuth()
  const uid = user?.id ?? null
  const [server, setServer] = useState({ uid: null, map: EMPTY })
  const [waiting, setWaiting] = useState(read)
  const [problem, setProblem] = useState('')      // why the last send failed; the next edit or visit tries again
  const busy = useRef(false)
  const ready = uid === null || server.uid === uid
  const saved = uid !== null && server.uid === uid ? server.map : EMPTY

  useEffect(() => {
    if (uid === null) return
    let live = true, timer
    const load = () => api('/notes').then(map => { if (live) setServer({ uid, map }) }).catch(() => { if (live) timer = setTimeout(load, 15000) })
    load()
    return () => { live = false; clearTimeout(timer) }
  }, [uid])

  // Send what is waiting, one note at a time. Notes that another account left in this browser are not touched.
  useEffect(() => {
    if (uid === null || !ready || problem || busy.current) return
    const key = Object.keys(waiting).find(k => waiting[k].by === uid || waiting[k].by === null)
    if (!key) return
    const { text, by } = waiting[key], old = saved[key]
    // Written before logging in, while the account already has a note here: keep both
    const full = (by === null && old && text && !old.includes(text) ? `${old}\n\n${text}` : by === null && old ? old : text).slice(0, MAX_NOTE)
    busy.current = true
    api(`/notes/${key}`, { method: 'PUT', body: { text: full } })
      .then(() => {
        setServer(s => { if (s.uid !== uid) return s; const map = { ...s.map }; if (full.trim()) map[key] = full.trim(); else delete map[key]; return { uid, map } })
        busy.current = false
        const now = read()
        if (now[key]?.text === text) delete now[key]      // unless it was edited again in the meantime
        write(now); setWaiting(now)
      })
      .catch(e => { busy.current = false; setProblem(e.message || 'Could not save') })
  }, [uid, ready, waiting, saved, problem])

  const setNote = useCallback((key, text) => {
    const next = read()
    if (uid === null && !text.trim()) delete next[key]
    else next[key] = { text: text.slice(0, MAX_NOTE), by: uid }
    write(next); setWaiting(next); setProblem('')
  }, [uid])

  const notes = { ...saved }
  for (const [k, v] of Object.entries(waiting)) if (v.by === uid || (v.by === null && !(k in saved))) { if (v.text.trim()) notes[k] = v.text; else delete notes[k] }
  const pending = uid !== null && Object.values(waiting).some(v => v.by === uid)

  return <Ctx.Provider value={{ notes, setNote, ready, problem, pending }}>{children}</Ctx.Provider>
}

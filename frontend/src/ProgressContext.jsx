import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './AuthContext'

// Keeps the signed-in user's progress: { 'course:uvm': [0, 2], 'project:p-alu': [1], ... }
// Each list holds the indexes of finished steps (modules, questions, milestones...).
const Ctx = createContext(null)
export const useProgress = () => useContext(Ctx)

// key for an item, e.g. itemKey('projects', 'p-alu') -> 'project:p-alu'
const PREFIX = { courses: 'course', interview: 'interview', projects: 'project', internships: 'internship' }
export const itemKey = (kind, id) => `${PREFIX[kind]}:${id}`

const EMPTY = {}

// The learner's own calendar date (YYYY-MM-DD), so daily streaks follow their midnight
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function ProgressProvider({ children }) {
  const { user } = useAuth()
  const uid = user?.id
  const [data, setData] = useState({ uid: null, map: EMPTY })   // progress of the user it was loaded for
  const map = uid && data.uid === uid ? data.map : EMPTY
  const ready = !uid || data.uid === uid
  const ref = useRef(map)
  useEffect(() => { ref.current = map }, [map])

  useEffect(() => {
    if (!uid) return
    let live = true
    api('/progress')
      .then(m => { if (live) setData({ uid, map: m }) })
      .catch(() => { if (live) setData({ uid, map: EMPTY }) })
    return () => { live = false }
  }, [uid])

  const steps = useCallback(key => map[key] || [], [map])

  const save = useCallback(async (key, next) => {
    const prev = ref.current[key] || []
    const put = v => setData(d => ({ ...d, map: { ...d.map, [key]: v } }))
    put(next)                                       // optimistic
    try { await api(`/progress/${key}`, { method: 'PUT', body: { steps: next, today: localDay() } }) }
    catch (e) { put(prev); throw e }
  }, [])

  const toggle = useCallback((key, i) => {
    const cur = ref.current[key] || []
    return save(key, cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i].sort((a, b) => a - b))
  }, [save])

  // percentage of `total` steps finished for an item
  const pct = useCallback((key, total) => (total ? Math.round(100 * (map[key] || []).filter(i => i < total).length / total) : 0), [map])

  return <Ctx.Provider value={{ map, ready, steps, toggle, save, pct }}>{children}</Ctx.Provider>
}

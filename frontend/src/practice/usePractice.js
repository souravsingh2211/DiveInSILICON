import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../AuthContext'
import { useProgress } from '../ProgressContext'

const KEY = 'practice:rtl'          // one progress item, the steps are the problem numbers from list.js
const STORE = 'dis_practice'        // solved here but not on the account yet

const read = () => { try { const v = JSON.parse(localStorage.getItem(STORE)); return Array.isArray(v) ? v.filter(Number.isInteger) : [] } catch { return [] } }
const write = v => { try { if (v.length) localStorage.setItem(STORE, JSON.stringify(v)); else localStorage.removeItem(STORE) } catch { /* storage blocked */ } }
const union = (a, b) => [...new Set([...a, ...b])].sort((x, y) => x - y)

/** Solved problems. They are kept in this browser first, and move to the account as soon as the visitor is logged in. */
export function usePractice() {
  const { user } = useAuth()
  const { steps, save, ready } = useProgress()
  const [local, setLocal] = useState(read)
  const [failed, setFailed] = useState(false)
  const saved = steps(KEY)
  const busy = useRef(false)

  // After a failed save, wait for the next solve or visit instead of trying in a loop
  useEffect(() => {
    if (!user || !ready || !local.length || failed || busy.current) return
    busy.current = true
    Promise.resolve()                 // the progress provider finishes its own update first
      .then(() => save(KEY, union(saved, local)))
      .then(() => { const rest = read().filter(n => !local.includes(n)); write(rest); setLocal(rest) })
      .catch(() => setFailed(true))
      .finally(() => { busy.current = false })
  }, [user, ready, local, saved, failed, save])

  const solve = useCallback(n => {
    const next = union(read(), [n])
    write(next); setLocal(next); setFailed(false)
  }, [])

  return { solved: user ? union(saved, local) : local, solve, unsaved: !!user && failed }
}

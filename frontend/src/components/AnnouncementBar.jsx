import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { currentNews } from '../announcements.data'
import './AnnouncementBar.css'

const STORE = 'dis_news_closed'
const readClosed = () => { try { const v = JSON.parse(localStorage.getItem(STORE)); return Array.isArray(v) ? v : [] } catch { return [] } }

// Thin strip above every page. Closing it hides the news shown now; a new entry brings it back.
export default function AnnouncementBar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [closed, setClosed] = useState(readClosed)
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const news = currentNews(user).filter(a => !closed.includes(a.id))
  const n = news.length

  useEffect(() => {
    if (n < 2 || hold || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    const t = setInterval(() => setAt(i => i + 1), 6000)
    return () => clearInterval(t)
  }, [n, hold])

  if (!n || pathname === '/playground') return null
  const a = news[at % n]
  const close = () => {
    const ids = [...closed, ...news.map(x => x.id)].slice(-50)
    setClosed(ids)
    try { localStorage.setItem(STORE, JSON.stringify(ids)) } catch { /* storage blocked: closed for this visit only */ }
  }

  return (
    <aside className="an" aria-label="What's new" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <a key={a.id} className="an-link" href={a.to} onClick={e => { e.preventDefault(); nav(a.to) }}>
        <b>{a.tag}</b><span>{a.text}</span><u>{a.cta}</u>
      </a>
      {n > 1 && <button type="button" className="an-next" aria-label="Next announcement" onClick={() => setAt(i => i + 1)}>{at % n + 1}/{n}</button>}
      <button type="button" className="an-x" aria-label="Close announcements" onClick={close}>×</button>
    </aside>
  )
}

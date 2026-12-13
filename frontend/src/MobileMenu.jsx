import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { NAV } from './catalog.data'
import { openSearch } from './components/search'
import './MobileMenu.css'

// Hamburger menu for small screens, where the nav links are hidden. Shown only below 900px.
export default function MobileMenu() {
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const { pathname } = useLocation()
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') setOpen(false) }
    const onDown = e => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [open])

  const go = path => { setOpen(false); nav(path) }
  const isOn = path => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/'))

  return (
    <div className="mm" ref={box}>
      <button type="button" className="mm-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mm-panel" onClick={() => setOpen(o => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <div id="mm-panel" className="mm-panel" role="menu" aria-label="Site">
          <button type="button" role="menuitem" className="mm-search" onClick={() => { setOpen(false); openSearch() }}>Search…</button>
          {NAV.map(([label, path]) => (
            <button key={path} type="button" role="menuitem" className={isOn(path) ? 'mm-on' : ''} aria-current={isOn(path) ? 'page' : undefined} onClick={() => go(path)}>{label}</button>
          ))}
        </div>
      )}
    </div>
  )
}

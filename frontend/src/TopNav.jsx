import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { NAV } from './catalog.data'
import ThemeToggle from './ThemeToggle'
import MobileMenu from './MobileMenu'
import { SearchButton } from './components/SearchButton'

// Navbar shared by the Courses, catalog, detail and dashboard pages. Needs the `.cr` wrapper (pages/Courses.css).
export default function TopNav({ active }) {
  const nav = useNavigate()
  const { pathname, search } = useLocation()
  const { user, logout } = useAuth()
  return (
    <nav className="cr-nav">
      <button type="button" className="cr-logo" onClick={() => nav('/')}>DiveInSILICON</button>
      <div className="cr-links">
        {NAV.map(([label, path]) => (
          <button key={path} type="button" className={path === active ? 'cr-on' : ''} onClick={() => nav(path)}>{label}</button>
        ))}
      </div>
      <div className="tt-right">
        <SearchButton />
        <ThemeToggle />
        {!user
          ? <button type="button" className="cr-pill" onClick={() => nav('/login', { state: { from: pathname + search } })}>Log in</button>
          : active === '/dashboard'
            ? <button type="button" className="cr-pill" onClick={() => { logout(); nav('/') }}>Log out</button>
            : <button type="button" className="cr-pill" onClick={() => nav('/dashboard')}>Dashboard</button>}
        <MobileMenu />
      </div>
    </nav>
  )
}

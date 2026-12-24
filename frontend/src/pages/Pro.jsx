import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import { PRO_COURSES, buyPro, rupees } from '../billing'
import { COURSES } from '../courses.data'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'
import './Pro.css'

const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

export default function Pro() {
  const nav = useNavigate()
  const { user, refreshUser } = useAuth()
  const [cfg, setCfg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    api('/billing/config').then(c => { if (live) setCfg(c) }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [])

  const buy = async () => {
    setBusy(true); setError('')
    try { if (await buyPro(user)) await refreshUser() }
    catch (e) { setError(e.message); refreshUser().catch(() => {}) }
    finally { setBusy(false) }
  }

  const modules = PRO_COURSES.reduce((a, c) => a + c.modules, 0)
  return (
    <div className="cr">
      <TopNav active={null} />
      <main className="dt">
        <div className="pro-top">
          <header>
            <h1>{user?.pro ? 'You have Pro.' : 'Go deeper with Pro.'}</h1>
            <p className="in-lead">{user?.pro ? 'Every course on DiveInSILICON is open for you. Pick one below.' : `Open the ${PRO_COURSES.length} advanced courses with one payment. The other ${COURSES.length - PRO_COURSES.length} courses stay free.`}</p>
            <ul className="pro-list">
              <li><Tick />{PRO_COURSES.length} courses with {modules} modules</li>
              <li><Tick />Self-check answers and certificates for each course</li>
              <li><Tick />One payment, no subscription</li>
            </ul>
          </header>
          {!user?.pro && (
            <section className="pro-buy dt-glass" aria-label="Buy Pro">
              <b className="pro-price">{cfg ? rupees(cfg.price) : '…'}</b>
              <span>one-time payment</span>
              {!user
                ? <button type="button" className="cr-go" onClick={() => nav('/login', { state: { from: '/pro' } })}>Log in to get Pro</button>
                : <button type="button" className="cr-go" disabled={busy || !cfg?.enabled} onClick={buy}>{busy ? 'Opening payment…' : cfg && !cfg.enabled ? 'Payments open soon' : 'Unlock Pro'}</button>}
              <small>Paid through Razorpay. Your card and UPI details never reach our server.</small>
              {error && <p className="db-msg db-bad" role="alert">{error}</p>}
            </section>
          )}
        </div>
        <h2 className="dt-h2">Courses in Pro</h2>
        <div className="dt-rel">
          {PRO_COURSES.map(c => (
            <button key={c.id} type="button" className="dt-link dt-glass" data-tilt onClick={() => nav(`/courses/${c.id}`)}>
              <small>{c.level} · {c.modules} modules</small><b>{c.title}</b><small>{user?.pro ? 'Open course' : 'First module free'} &rarr;</small>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

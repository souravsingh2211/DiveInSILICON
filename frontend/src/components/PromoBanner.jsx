import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './PromoBanner.css'

/** Wide banner that rotates through slides: [{ id, kicker, title, text, cta, to, tone, icon }]. Needs the `.cr` wrapper. */
export default function PromoBanner({ slides, label }) {
  const nav = useNavigate()
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const n = slides.length
  useEffect(() => {
    if (n < 2 || hold || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    const t = setInterval(() => setAt(i => i + 1), 7000)
    return () => clearInterval(t)
  }, [n, hold, at])
  if (!n) return null
  const i = at % n, s = slides[i]
  return (
    <section className={`pb pb-${s.tone}`} aria-label={label} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="pb-in" key={s.id}>
        <div className="pb-copy">
          <small>{s.kicker}</small>
          <h2>{s.title}</h2>
          <p>{s.text}</p>
        </div>
        <button type="button" className="pb-cta" onClick={() => nav(s.to)}>{s.cta}</button>
        <svg className="pb-art" viewBox="0 0 24 24" aria-hidden="true"><path d={s.icon} /></svg>
      </div>
      {n > 1 && <div className="pb-dots">{slides.map((x, k) => <button key={x.id} type="button" aria-label={`Banner ${k + 1}`} aria-current={k === i} onClick={() => setAt(k)} />)}</div>}
    </section>
  )
}

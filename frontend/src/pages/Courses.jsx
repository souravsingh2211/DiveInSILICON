import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { STAGES, COURSES } from '../courses.data'
import { MODULES } from '../details.data'
import { isLocked, PRO_COURSES } from '../billing'
import PromoBanner from '../components/PromoBanner'
import TopNav from '../TopNav'
import CourseThumbnail from '../components/CourseThumbnail'
import './Catalog.css'
import './Courses.css'
import './Pro.css'

const LOGIC_GATES = [
  { id: 'and', label: 'AND', expression: 'Y = A · B' },
  { id: 'or', label: 'OR', expression: 'Y = A + B' },
  { id: 'xor', label: 'XOR', expression: 'Y = A ⊕ B' },
  { id: 'not', label: 'NOT', expression: 'Y = ¬A' },
]

function GateLab({ onPlayground }) {
  const [gate, setGate] = useState('and')
  const [a, setA] = useState(false)
  const [b, setB] = useState(false)
  const result = gate === 'and' ? a && b : gate === 'or' ? a || b : gate === 'xor' ? a !== b : !a
  const selectedGate = LOGIC_GATES.find(item => item.id === gate)
  const outputStart = gate === 'and' ? 225 : gate === 'not' ? 240 : 235

  return (
    <section className="cr-lab" data-tilt="subtle" aria-labelledby="cr-lab-title">
      <div className="cr-lab-copy">
        <span className="cr-lab-kicker"><i aria-hidden="true" /> VLSI LAB <b>01</b></span>
        <h2 id="cr-lab-title">See a logic gate come alive.</h2>
        <p>Flip the inputs and watch the output change. It’s the same digital logic you’ll later write in Verilog and build from CMOS transistors.</p>

        <div className="cr-gate-picker" role="group" aria-label="Choose a logic gate">
          {LOGIC_GATES.map(item => (
            <button key={item.id} type="button" aria-pressed={gate === item.id} onClick={() => setGate(item.id)}>{item.label}</button>
          ))}
        </div>

        <div className="cr-inputs" role="group" aria-label="Toggle logic inputs">
          <button type="button" className={a ? 'is-high' : ''} aria-pressed={a} onClick={() => setA(value => !value)}>
            <span className="cr-input-name">Input A</span><span className="cr-switch"><i aria-hidden="true" />{a ? 'HIGH · 1' : 'LOW · 0'}</span>
          </button>
          <button type="button" className={(b ? 'is-high ' : '') + (gate === 'not' ? 'is-unused' : '')} aria-pressed={b} disabled={gate === 'not'} onClick={() => setB(value => !value)}>
            <span className="cr-input-name">Input B</span><span className="cr-switch"><i aria-hidden="true" />{gate === 'not' ? 'Not used' : b ? 'HIGH · 1' : 'LOW · 0'}</span>
          </button>
        </div>

        <div className="cr-lab-footer">
          <span className="cr-equation"><b>{selectedGate.label}</b><span>{selectedGate.expression}</span></span>
          <button type="button" className="cr-lab-link" onClick={onPlayground}>Continue in Verilog Playground <span aria-hidden="true">→</span></button>
        </div>
      </div>

      <div className="cr-circuit" data-high={result}>
        <div className="cr-circuit-head"><span><i aria-hidden="true" /> LIVE CIRCUIT</span><span>CMOS logic · 2 inputs</span></div>
        <svg className="cr-schematic" viewBox="0 0 380 160" role="img" aria-label={`${selectedGate.label} gate with A ${a ? 'high' : 'low'}, B ${b ? 'high' : 'low'}, output ${result ? 'high' : 'low'}`}>
          <path className={'cr-wire ' + (a ? 'is-hot' : '')} d={gate === 'not' ? 'M24 80 H158' : 'M24 58 H158'} />
          {gate !== 'not' && <path className={'cr-wire ' + (b ? 'is-hot' : '')} d="M24 102 H158" />}
          <path className={'cr-wire ' + (result ? 'is-hot' : '')} d={`M${outputStart} 80 H346`} />
          <circle className={'cr-port ' + (a ? 'is-hot' : '')} cx="24" cy={gate === 'not' ? '80' : '58'} r="5" />
          {gate !== 'not' && <circle className={'cr-port ' + (b ? 'is-hot' : '')} cx="24" cy="102" r="5" />}
          <text className="cr-wire-label" x="8" y={gate === 'not' ? '73' : '51'}>A</text>
          {gate !== 'not' && <text className="cr-wire-label" x="8" y="95">B</text>}
          <g className="cr-gate-symbol">
            {gate === 'and' && <path d="M158 42 H187 A38 38 0 0 1 187 118 H158 Z" />}
            {gate === 'or' && <path d="M158 42 Q178 80 158 118 Q207 118 235 80 Q207 42 158 42 Z" />}
            {gate === 'xor' && <><path className="cr-xor-arc" d="M148 42 Q168 80 148 118" /><path d="M158 42 Q178 80 158 118 Q207 118 235 80 Q207 42 158 42 Z" /></>}
            {gate === 'not' && <><path d="M158 42 L224 80 L158 118 Z" /><circle className="cr-inverter-dot" cx="231" cy="80" r="6" /></>}
          </g>
          <text className="cr-gate-text" x={gate === 'and' ? '177' : gate === 'not' ? '168' : '177'} y="84">{selectedGate.label}</text>
          <circle className={'cr-led ' + (result ? 'is-on' : '')} cx="352" cy="80" r="9" />
          <text className="cr-output-label" x="334" y="112">Y</text>
        </svg>
        <div className="cr-readout" aria-live="polite">
          <div><span>Output Y</span><small>A={Number(a)}{gate === 'not' ? '' : ` · B=${Number(b)}`}</small></div>
          <strong className={result ? 'is-high' : ''}>{result ? 'HIGH · 1' : 'LOW · 0'}</strong>
        </div>
        <div className="cr-circuit-note"><span>CMOS idea</span><b>{result ? 'The path is conducting' : 'The output is holding low'}</b></div>
      </div>
    </section>
  )
}

export default function Courses() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { pct } = useProgress()
  // the chosen stage lives in the URL (/courses?stage=rtl), so it can be linked to and survives a reload
  const [params, setParams] = useSearchParams()
  const stage = STAGES.some(s => s.id === params.get('stage')) ? params.get('stage') : 'all'
  const setStage = id => setParams(id === 'all' ? {} : { stage: id }, { replace: true })
  const [q, setQ] = useState('')

  const totals = useMemo(() => ({
    courses: COURSES.length,
    lessons: COURSES.reduce((a, c) => a + (MODULES[c.id] || []).length, 0),
    hours: COURSES.reduce((a, c) => a + c.hours, 0),
  }), [])
  const count = id => COURSES.filter(c => c.stage === id).length
  const [plan, setPlan] = useState('All')   // All, Free or Pro
  const active = STAGES.find(s => s.id === stage)
  const idx = STAGES.findIndex(s => s.id === stage)   // pulse sits on the clicked stage (-1 = none)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return COURSES.filter(c => (stage === 'all' || c.stage === stage) && (plan === 'All' || !!c.pro === (plan === 'Pro')) && (c.title + ' ' + c.blurb + ' ' + c.skills.join(' ')).toLowerCase().includes(s))
  }, [stage, q, plan])

  const open = c => nav(`/courses/${c.id}`)

  // soft light that follows the cursor inside a card
  const spot = e => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', e.clientX - r.left + 'px')
    e.currentTarget.style.setProperty('--my', e.clientY - r.top + 'px')
  }

  return (
    <div className="cr">
      <TopNav active="/courses" />

      <header className="cr-head">
        <h1>Learn how chips get made.</h1>
        <p>From transistors to tape-out. Every course sits on the chip design flow, so you always know what comes next.</p>
        <div className="cr-stats">
          <span><b>{totals.courses}</b> courses</span>
          <span><b>{STAGES.length}</b> flow stages</span>
          <span><b>{totals.lessons}</b> modules</span>
          <span><b>{totals.hours}</b> hours</span>
        </div>
        <button type="button" className="cr-go" style={{ marginTop: 18 }} onClick={() => nav('/roadmap')}>Open full study roadmap <span aria-hidden="true">→</span></button>
      </header>

      {!user?.pro && (
        <div className="pb-page"><PromoBanner label="DiveInSILICON Pro" slides={[
          { id: 'pro', kicker: 'Pro', title: `${PRO_COURSES.length} advanced courses, one payment`, text: 'UVM, STA, physical design, DFT and more. The first module of each is free to read.', cta: 'See Pro', to: '/pro', tone: 'plum', icon: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8Z' },
        ]} /></div>
      )}

      <GateLab onPlayground={() => nav('/playground')} />

      <section className="cr-road" aria-label="Chip design flow">
        <div className="cr-panel">
          <div className="cr-scroll">
            <div className="cr-flow">
              <i className="cr-fill" style={{ width: idx < 0 ? 0 : idx * 12.5 + '%', opacity: idx < 0 ? 0 : 1 }} />
              <i className="cr-pulse" style={{ left: (idx < 0 ? .5 : idx + .5) * 12.5 + '%', opacity: idx < 0 ? 0 : 1 }} />
              {STAGES.map((s, i) => (
                <button key={s.id} type="button" className={'cr-node' + (idx === i ? ' cr-on' : '') + (idx > i ? ' cr-done' : '')} aria-pressed={idx === i}
                  onClick={() => setStage(stage === s.id ? 'all' : s.id)}>
                  <span className="cr-dot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={s.icon} /></svg></span>
                  <span className="cr-step">Stage {i + 1}</span>
                  <span className="cr-name">{s.label}</span>
                  <span className="cr-cnt">{count(s.id)} {count(s.id) === 1 ? 'course' : 'courses'}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="cr-stagedesc">
            {active ? <><span><b>{active.label}.</b> {active.desc}</span><button type="button" className="cr-clear" onClick={() => setStage('all')}>Show all</button></> : 'Pick a stage to see its courses, or start at Stage 1 and follow the flow.'}
          </p>
        </div>
      </section>

      <div className="cr-bar">
        <label className="cr-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" placeholder="Search courses or skills (e.g. UVM, STA)" aria-label="Search courses" value={q} onChange={e => setQ(e.target.value)} />
        </label>
        <div className="cr-chips" role="group" aria-label="Filter by plan">
          {['All', 'Free', 'Pro'].map(x => <button key={x} type="button" aria-pressed={plan === x} className={'cr-chip' + (plan === x ? ' cr-on' : '')} onClick={() => setPlan(x)}>{x}</button>)}
        </div>
        <span className="cr-found">{list.length} {list.length === 1 ? 'course' : 'courses'}</span>
      </div>

      <main className="cr-grid">
        {list.map((c, i) => {
          const p = user ? pct(itemKey('courses', c.id), (MODULES[c.id] || []).length) : 0
          const si = STAGES.findIndex(s => s.id === c.stage)
          return (
            <article className="cr-card cr-click" data-tilt key={c.id} onClick={() => open(c)} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }} onPointerMove={spot}>
              <CourseThumbnail topic={c.id} />
              <div className="cr-top">
                <div className="cr-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAGES[si].icon} /></svg></div>
                <span className="cr-tag">Stage {si + 1} · {STAGES[si].label}</span>
                {c.pro && <span className="pro-tag">Pro</span>}
              </div>
              <h3>{c.title}</h3>
              <p>{c.blurb}</p>
              <div className="cr-skills">{c.skills.map(k => <span key={k}>{k}</span>)}</div>
              <div className="cr-meta"><span>{c.level}</span><span>{(MODULES[c.id] || []).length} modules</span><span>{c.hours} hours</span></div>
              {p > 0 && <div className="cr-bar2" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{ width: p + '%' }} /></div>}
              <div className="cr-foot">
                <span className="cr-pct">{p === 100 ? 'Completed' : p > 0 ? `${p}% done` : isLocked(c, user) ? 'First module free' : 'Not started'}</span>
                <button type="button" className="cr-go" onClick={e => { e.stopPropagation(); open(c) }}>{p === 100 ? 'Review' : p > 0 ? 'Continue' : isLocked(c, user) ? 'Preview' : 'Start'}</button>
              </div>
            </article>
          )
        })}
        {list.length === 0 && <p className="cr-empty">No courses match. Try another stage or a different search.</p>}
      </main>
    </div>
  )
}

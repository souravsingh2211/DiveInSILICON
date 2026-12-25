import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { baud, fifoDepth, forms, mtbf, parseNumber, power, timing } from '../practice/calc'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'
import './Tools.css'

const num = (v, d = 3) => (Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d }) : 'no limit')

function years(log10) {
  const s = 10 ** log10 * 365.25 * 86400
  if (log10 >= 6) return `about 10^${Math.floor(log10)} years`
  if (log10 >= 0) return `${num(10 ** log10, 1)} years`
  if (s >= 86400) return `${num(s / 86400, 1)} days`
  return s >= 1 ? `${num(s, 1)} seconds` : 'less than a second'
}

// Each calculator: fields [key, label, unit, start value, may be negative], and a function that gives [label, value, tone] rows.
const CALCS = [
  { id: 'timing', title: 'Setup and hold slack', about: 'One path from a flip-flop to the next. A positive slack means the check passes.',
    fields: [['period', 'Clock period', 'ns', 5], ['tcq', 'Clock-to-Q', 'ns', 0.5], ['max', 'Slowest logic path', 'ns', 3.2], ['min', 'Fastest logic path', 'ns', 0.1], ['setup', 'Setup time', 'ns', 0.3], ['hold', 'Hold time', 'ns', 0.2], ['skew', 'Skew, capture minus launch', 'ns', 0, true]],
    run: v => { const r = timing(v); return [['Setup slack', `${num(r.setupSlack)} ns`, r.setupSlack >= -1e-9 ? 'ok' : 'no'], ['Hold slack', `${num(r.holdSlack)} ns`, r.holdSlack >= -1e-9 ? 'ok' : 'no'], ['Highest clock', r.fmax === Infinity ? 'no limit' : `${num(r.fmax, 1)} MHz`]] },
    note: 'Setup slack = period + skew - (clock-to-Q + slowest logic + setup). Hold slack = clock-to-Q + fastest logic - hold - skew. The period is not part of the hold check.' },
  { id: 'fifo', title: 'FIFO depth', about: 'How many words pile up while a burst is written faster than it is read.',
    fields: [['fw', 'Write clock', 'MHz', 80], ['fr', 'Read clock', 'MHz', 50], ['burst', 'Words in a burst', '', 120], ['wGap', 'Idle clocks after a write', '', 0], ['rGap', 'Idle clocks after a read', '', 0]],
    need: ['fw', 'fr', 'burst'],
    run: v => { const r = fifoDepth(v); return [['Smallest depth', r.keepsUp ? 'reader keeps up' : `${num(r.depth, 0)} words`], ['Burst takes', `${num(r.time, 1)} ns`], ['Read in that time', `${num(Math.min(r.read, v.burst), 0)} words`]] },
    note: 'Depth = burst - words read during the burst. For an asynchronous FIFO, add a few places for the synchroniser delay and round up to a power of two.' },
  { id: 'power', title: 'Power', about: 'Dynamic power from switching, plus leakage.',
    fields: [['activity', 'Activity factor', '0 to 1', 0.15], ['cap', 'Switched capacitance', 'pF', 1000], ['vdd', 'Supply voltage', 'V', 0.9], ['freq', 'Clock', 'MHz', 1000], ['leak', 'Leakage current', 'mA', 5]],
    run: v => { const r = power(v); return [['Total', `${num(r.total, 2)} mW`], ['Dynamic', `${num(r.dynamic, 2)} mW`], ['Leakage', `${num(r.leakage, 2)} mW`]] },
    note: 'Dynamic power = activity x C x VDD² x f. Lower the voltage by 10 % and it falls by 19 %.' },
  { id: 'baud', title: 'UART baud rate', about: 'The clock divider for a UART, and how far off the result is.',
    fields: [['clock', 'System clock', 'MHz', 100], ['rate', 'Baud rate', 'baud', 115200], ['over', 'Samples per bit', '', 16]],
    need: ['clock', 'rate', 'over'],
    run: v => { const r = baud(v); return [['Divide by', num(r.divide, 0)], ['Real rate', `${num(r.actual, 0)} baud`], ['Error', `${num(r.error, 2)} %`, Math.abs(r.error) <= 2 ? 'ok' : 'no']] },
    note: 'Stay within about 2 %. The error adds up over the ten bits of a frame. Use 1 sample per bit for a simple transmitter.' },
  { id: 'mtbf', title: 'Synchroniser MTBF', about: 'How long, on average, until a metastable value gets through.',
    fields: [['settle', 'Time to settle', 'ns', 1.5], ['tau', 'Flip-flop tau', 'ps', 30], ['window', 'Flip-flop window T0', 'ps', 20], ['fclk', 'Receiving clock', 'MHz', 500], ['fdata', 'Data changes', 'MHz', 50]],
    need: ['tau', 'window', 'fclk', 'fdata'],
    run: v => { const r = mtbf(v); return [['One failure every', years(r.log10), r.log10 >= 2 ? 'ok' : 'no']] },
    note: 'MTBF = e^(settle / tau) / (T0 x clock x data rate). The settling time is in the exponent, so one more flip-flop helps enormously. Take tau and T0 from your cell library; the values here are only examples.' },
]

function Calc({ c }) {
  const [text, setText] = useState(() => Object.fromEntries(c.fields.map(([k, , , v]) => [k, String(v)])))
  const v = Object.fromEntries(Object.entries(text).map(([k, t]) => [k, t.trim() === '' ? NaN : Number(t)]))
  const bad = c.fields.find(([k, , , , neg]) => !Number.isFinite(v[k]) || (!neg && v[k] < 0) || (c.need?.includes(k) && v[k] === 0))
  const rows = bad ? null : c.run(v)
  return (
    <section className="tl dt-glass" id={c.id} aria-labelledby={`h-${c.id}`}>
      <h2 id={`h-${c.id}`}>{c.title}</h2>
      <p>{c.about}</p>
      <div className="tl-in">{c.fields.map(([k, label, unit]) => (
        <label key={k}><span>{label}{unit && <small> ({unit})</small>}</span>
          <input type="text" inputMode="decimal" value={text[k]} aria-invalid={bad?.[0] === k} onChange={e => setText(t => ({ ...t, [k]: e.target.value }))} /></label>
      ))}</div>
      <Out rows={rows} error={bad && `Please enter ${bad[4] ? 'a number' : c.need?.includes(bad[0]) ? 'a number above 0' : 'a number, 0 or more'} for “${bad[1]}”.`} />
      <p className="tl-note">{c.note}</p>
    </section>
  )
}

function Out({ rows, error }) {
  return <dl className="tl-out" aria-live="polite">{error ? <p>{error}</p> : rows.map(([k, val, tone]) => <div key={k} className={tone ? `tl-${tone}` : ''}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>
}

function Numbers() {
  const [text, setText] = useState('-5')
  const [width, setWidth] = useState(8)
  const v = parseNumber(text, width)
  const f = v == null ? null : forms(v, width)
  return (
    <section className="tl dt-glass" id="numbers" aria-labelledby="h-numbers">
      <h2 id="h-numbers">Number converter</h2>
      <p>One value in every form, including two’s complement and Gray code.</p>
      <div className="tl-in">
        <label><span>Number</span><input type="text" value={text} spellCheck="false" autoComplete="off" aria-invalid={!f} onChange={e => setText(e.target.value)} /></label>
        <label><span>Width<small> (bits)</small></span><select value={width} onChange={e => setWidth(Number(e.target.value))}>{[4, 8, 12, 16, 24, 32, 64].map(w => <option key={w}>{w}</option>)}</select></label>
      </div>
      <Out error={!f && `Write a number that fits in ${width} bits, such as 42, -5, 0x2A, 0b1010 or 8'hFF.`}
        rows={f && [['Unsigned', f.unsigned], ['Signed', f.signed], ['Hex', f.hex], ['Binary', f.binary], ['As Gray code', f.gray], ['Number of ones', f.ones]]} />
      <p className="tl-note">The same bits can mean two different numbers. Signed reads the top bit as a minus sign.</p>
    </section>
  )
}

export default function Tools() {
  const nav = useNavigate()
  return (
    <div className="cr">
      <TopNav active="/practice" />
      <main className="dt tl-page">
        <button type="button" className="dt-back" onClick={() => nav('/practice')}>&larr; Practice</button>
        <h1>Calculators</h1>
        <p className="in-lead">The sums that come up in homework, interviews and real blocks. Change a value and the result follows.</p>
        <div className="tl-grid"><Calc c={CALCS[0]} /><Numbers />{CALCS.slice(1).map(c => <Calc key={c.id} c={c} />)}</div>
      </main>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import CodeBlock from '../components/CodeBlock'
import { openPlayground } from '../components/playground/playground'
import { kmapVerilog, layout, minimise, readAnswer, readList } from '../lab/kmap'
import { MAX_STATES, PRESETS, check, detector, fsmVerilog, run } from '../lab/fsm'
import { GATES, cmosVerilog, conducts, dual, effort, fraction, inputs, leaves, output, parse, place, show, widths } from '../lab/cmos'
import TopNav from '../TopNav'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Info.css'
import './Tools.css'
import './Lab.css'

const TOOLS = [
  ['kmap', 'K-map solver', 'Fill the map and see the groups, the smallest expression and Verilog that you can simulate here.'],
  ['fsm', 'State machine builder', 'Edit states or make a sequence detector, step through it, and simulate the Verilog it writes.'],
  ['cmos', 'CMOS gate viewer', 'Switch the inputs and watch which transistors pull the output up or down.'],
]

export default function Lab() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tool = TOOLS.find(t => t[0] === params.get('tool')) || TOOLS[0]
  return (
    <div className="cr">
      <TopNav active="/practice" />
      <main className="dt tl-page lb">
        <button type="button" className="dt-back" onClick={() => nav('/practice')}>&larr; Practice</button>
        <h1>Design lab</h1>
        <div className="cr-chips lb-tabs" role="group" aria-label="Tool">
          {TOOLS.map(([id, t]) => <button key={id} type="button" className={'cr-chip' + (id === tool[0] ? ' cr-on' : '')} aria-pressed={id === tool[0]} onClick={() => setParams({ tool: id }, { replace: true })}>{t}</button>)}
        </div>
        <p className="lb-about">{tool[2]}</p>
        {tool[0] === 'kmap' ? <Kmap /> : tool[0] === 'fsm' ? <Fsm /> : <Cmos />}
      </main>
    </div>
  )
}

function Code({ title, make }) {
  const { design, tb } = make
  return <CodeBlock code={design} lang="verilog" name={title} run={() => openPlayground({ title, design, tb })} />
}

// ---------- K-map ----------
const HUES = ['#6fe8c8', '#ffb86b', '#9db6ff', '#ff9fae', '#e3a1ff', '#ffe27a', '#7fd6ff', '#b8f07a']
const START = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 'x', 0, 1, 0, 'x']

// Which sides of a cell are closed for a group. A group that wraps around stays open at the edge of the map.
function sides(grid, r, c, has) {
  const R = grid.length, C = grid[0].length
  const shut = (dr, dc) => {
    const nr = r + dr, nc = c + dc
    if (nr >= 0 && nr < R && nc >= 0 && nc < C) return !has(grid[nr][nc])
    const other = grid[(r - dr + R) % R][(c - dc + C) % C]
    return !(has(grid[(nr + R) % R][(nc + C) % C]) && !has(other))
  }
  return { top: shut(-1, 0), right: shut(0, 1), bottom: shut(1, 0), left: shut(0, -1) }
}

function Kmap() {
  const [cells, setCells] = useState(START)
  const [form, setForm] = useState('sop')
  const [hidden, setHidden] = useState(false)       // true while solving an exercise
  const [answer, setAnswer] = useState('')
  const [said, setSaid] = useState(null)
  const [list, setList] = useState(null)            // text while the minterm fields are being edited
  const n = Math.log2(cells.length)
  const map = layout(n), grid = map.rows.map(r => r.cells)
  const result = useMemo(() => minimise(cells, form), [cells, form])

  const change = next => { setCells(next); setSaid(null); setList(null) }
  const flip = m => change(cells.map((v, k) => (k === m ? (v === 0 ? 1 : v === 1 ? 'x' : 0) : v)))
  const at = v => cells.flatMap((c, m) => (c === v ? [m] : [])).join(', ')
  const text = list || { one: at(1), dc: at('x') }
  const one = readList(text.one, cells.length), dc = readList(text.dc, cells.length)
  const typed = (k, v) => {
    const t = { ...text, [k]: v }; setList(t); setSaid(null)
    const o = readList(t.one, cells.length), d = readList(t.dc, cells.length)
    if (o && d) setCells(cells.map((_, m) => (o.includes(m) ? 1 : d.includes(m) ? 'x' : 0)))
  }
  const exercise = () => {
    let next
    do next = cells.map(() => { const r = Math.random(); return r < .46 ? 1 : r < .56 ? 'x' : 0 })
    while (minimise(next).constant !== null || minimise(next).terms.length < 2)
    change(next); setHidden(true); setAnswer(''); setForm('sop')
  }
  const judge = e => {
    e.preventDefault()
    try {
      const a = readAnswer(answer, n)
      const wrong = cells.findIndex((v, m) => v !== 'x' && a.out[m] !== v)
      const best = Math.min(minimise(cells, 'sop').literals, minimise(cells, 'pos').literals)
      if (wrong >= 0) setSaid(['no', `Not yet. For ${map.rowVars}${map.colVars} = ${wrong.toString(2).padStart(n, '0')} your expression gives ${a.out[wrong]}, but the map says ${cells[wrong]}.`])
      else if (a.literals > best) setSaid(['near', `Correct, with ${a.literals} literals. It can be done with ${best}. Look for bigger groups.`])
      else { setSaid(['ok', 'Correct, and it cannot get any shorter.']); setHidden(false) }
    } catch (err) { setSaid(['no', err.message]) }
  }

  return (
    <div className="lb-two">
      <section className="lb-panel" aria-label="Map">
        <div className="km" style={{ '--c': map.cols.length }}>
          <span className="km-corner" aria-hidden="true"><i>{map.colVars}</i><b>{map.rowVars}</b></span>
          {map.cols.map(c => <span key={c} className="km-h" aria-hidden="true">{c}</span>)}
          {map.rows.map((row, r) => [
            <span key={row.label} className="km-h" aria-hidden="true">{row.label}</span>,
            ...row.cells.map((m, c) => (
              <button key={m} type="button" className={`km-c km-${cells[m]}`} onClick={() => flip(m)} aria-label={`${map.rowVars}${map.colVars} ${m.toString(2).padStart(n, '0')}: ${cells[m] === 'x' ? "don't care" : cells[m]}`}>
                <small>{m}</small>{cells[m] === 'x' ? '×' : cells[m]}
                {!hidden && result.terms.map((t, k) => {
                  if (!t.cells.includes(m)) return null
                  const s = sides(grid, r, c, x => t.cells.includes(x)), gap = 5 + (k % 4) * 4, side = x => (s[x] ? gap : 0)
                  return <i key={k} aria-hidden="true" style={{ borderColor: HUES[k % HUES.length], top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left'),
                    borderTopWidth: s.top ? 2 : 0, borderRightWidth: s.right ? 2 : 0, borderBottomWidth: s.bottom ? 2 : 0, borderLeftWidth: s.left ? 2 : 0,
                    borderRadius: [s.top && s.left, s.top && s.right, s.bottom && s.right, s.bottom && s.left].map(x => (x ? '12px' : '0')).join(' ') }} />
                })}
              </button>
            )),
          ])}
        </div>
        <p className="lb-hint">Click a cell to go from 0 to 1 to × (don’t care).</p>
        <div className="lb-row">
          <div className="lb-seg" role="group" aria-label="Number of inputs">{[2, 3, 4].map(k => <button key={k} type="button" aria-pressed={n === k} onClick={() => { change(Array.from({ length: 2 ** k }, (_, m) => cells[m] ?? 0)); setHidden(false) }}>{k} inputs</button>)}</div>
          <button type="button" className="lb-ghost" onClick={() => { change(cells.map(() => 0)); setHidden(false) }}>Clear</button>
          <button type="button" className="lb-ghost" onClick={exercise}>Give me one to solve</button>
        </div>
      </section>

      <div className="lb-side">
        <section className="tl dt-glass">
          <h2>{hidden ? 'Your turn' : 'Smallest expression'}</h2>
          {hidden ? <p>Group the ones on paper, then write what you get. The groups stay hidden until you are done.</p> : <>
            <div className="lb-seg lb-light" role="group" aria-label="Form"><button type="button" aria-pressed={form === 'sop'} onClick={() => setForm('sop')}>Sum of products</button><button type="button" aria-pressed={form === 'pos'} onClick={() => setForm('pos')}>Product of sums</button></div>
            <p className="km-f" aria-live="polite">F = {result.constant !== null ? result.math : result.terms.map((t, k) => <span key={k}>{k > 0 && form === 'sop' && ' + '}<b style={{ '--hue': HUES[k % HUES.length] }}>{t.math}</b></span>)}</p>
            <p>{result.constant !== null ? 'The output never changes, so no gate is needed.' : `${result.terms.length} ${result.terms.length === 1 ? 'group' : 'groups'} of ${form === 'sop' ? 'ones' : 'zeros'}, ${result.literals} literals. A × joins a group only when it makes the group bigger.`}</p>
          </>}
          <form className="km-try" onSubmit={judge}>
            <label htmlFor="km-a">{hidden ? 'F =' : 'Check your own answer'}</label>
            <div><input id="km-a" value={answer} placeholder="A'B + C" autoComplete="off" spellCheck="false" onChange={e => { setAnswer(e.target.value); setSaid(null) }} /><button type="submit" className="cr-go">Check</button></div>
          </form>
          {said && <p className={`lb-said lb-${said[0]}`} role="status">{said[1]}</p>}
          {hidden && <div className="dt-acts"><button type="button" className="dt-btn" onClick={() => setHidden(false)}>Show the answer</button><button type="button" className="dt-btn" onClick={exercise}>Another one</button></div>}
        </section>
        <section className="tl dt-glass">
          <h2>As minterms</h2>
          <div className="tl-in">
            <label><span>Ones</span><input value={text.one} inputMode="numeric" autoComplete="off" aria-invalid={!one} onChange={e => typed('one', e.target.value)} onBlur={() => one && dc && setList(null)} /></label>
            <label><span>Don’t cares</span><input value={text.dc} inputMode="numeric" autoComplete="off" aria-invalid={!dc} onChange={e => typed('dc', e.target.value)} onBlur={() => one && dc && setList(null)} /></label>
          </div>
          {(!one || !dc) && <p className="lb-said lb-no" role="status">Use numbers from 0 to {cells.length - 1}, with commas between them.</p>}
        </section>
      </div>
      {!hidden && <div className="lb-code"><Code title="K-map function" make={kmapVerilog(cells, result)} /></div>}
    </div>
  )
}

// ---------- State machine ----------
const STORE = 'dis_fsm'
const sane = f => f && ['moore', 'mealy'].includes(f.type) && Array.isArray(f.states) && f.states.length > 0 && f.states.length <= MAX_STATES &&
  f.states.every(s => typeof s.name === 'string' && [0, 1].includes(s.z) && [s.next, s.out].every(a => Array.isArray(a) && a.length === 2) && s.next.every(t => Number.isInteger(t) && t >= 0 && t < f.states.length) && s.out.every(o => o === 0 || o === 1))
const readFsm = () => { try { const f = JSON.parse(localStorage.getItem(STORE)); return sane(f) ? f : null } catch { return null } }

function Fsm() {
  const [fsm, setFsm] = useState(() => readFsm() || detector('1011', 'mealy', true))
  const [pattern, setPattern] = useState('1011')
  const [type, setType] = useState('mealy')
  const [overlap, setOverlap] = useState(true)
  const [encoding, setEncoding] = useState('binary')
  const [bits, setBits] = useState('')
  const { error, lost } = check(fsm)
  const trace = run(fsm, bits), now = trace.at(-1)?.to ?? 0

  const put = (f, keep) => { setFsm(f); if (!keep) setBits(''); try { localStorage.setItem(STORE, JSON.stringify(f)) } catch { /* storage blocked */ } }
  const edit = (i, part) => put({ ...fsm, states: fsm.states.map((s, k) => (k === i ? { ...s, ...part } : s)) }, 'name' in part)
  const swap = (a, i, v) => a.map((x, k) => (k === i ? v : x))
  const okPattern = /^[01]{2,7}$/.test(pattern)
  const add = () => { let k = fsm.states.length; while (fsm.states.some(s => s.name === `S${k}`)) k++; put({ ...fsm, states: [...fsm.states, { name: `S${k}`, z: 0, next: [0, 0], out: [0, 0] }] }) }
  const drop = i => put({ ...fsm, states: fsm.states.filter((_, k) => k !== i).map(s => ({ ...s, next: s.next.map(t => (t === i ? 0 : t > i ? t - 1 : t)) })) })
  const feed = b => setBits(s => (s.length < 32 ? s + b : s))

  return (
    <>
      <section className="tl dt-glass lb-make" aria-label="Start from">
        <form onSubmit={e => { e.preventDefault(); if (okPattern) put(detector(pattern, type, overlap)) }}>
          <label><span>Detect this pattern</span><input value={pattern} inputMode="numeric" maxLength={7} aria-invalid={!okPattern} onChange={e => setPattern(e.target.value.replace(/[^01]/g, ''))} /></label>
          <label><span>Output</span><select value={type} onChange={e => setType(e.target.value)}><option value="mealy">Mealy</option><option value="moore">Moore</option></select></label>
          <label className="lb-check"><input type="checkbox" checked={overlap} onChange={e => setOverlap(e.target.checked)} /><span>Matches may overlap</span></label>
          <button type="submit" className="cr-go" disabled={!okPattern}>Build detector</button>
        </form>
        <div className="dt-acts"><span>Or start from</span>{Object.entries(PRESETS).map(([k, p]) => <button key={k} type="button" className="dt-btn" onClick={() => put(p.fsm)}>{p.label}</button>)}</div>
      </section>
      <div className="lb-two">
        <section className="lb-panel" aria-label="State diagram">
          <Diagram fsm={fsm} now={now} last={trace.at(-1)} />
          <p className="lb-hint">{fsm.type === 'mealy' ? 'Arrows show input / output.' : 'Arrows show the input. The number under a state is its output.'} The bright state is the current one.</p>
          <div className="lb-row">
            <button type="button" className="lb-ghost lb-bit" onClick={() => feed('0')}>Send 0</button>
            <button type="button" className="lb-ghost lb-bit" onClick={() => feed('1')}>Send 1</button>
            <button type="button" className="lb-ghost" disabled={!bits} onClick={() => setBits(s => s.slice(0, -1))}>Back</button>
            <button type="button" className="lb-ghost" disabled={!bits} onClick={() => setBits('')}>Reset</button>
            <label className="lb-bits"><span>or type bits</span><input value={bits} maxLength={32} inputMode="numeric" placeholder="1011011" onChange={e => setBits(e.target.value.replace(/[^01]/g, ''))} /></label>
          </div>
          {bits && <div className="lb-trace" tabIndex={0} role="group" aria-label="What happened"><table>
            <tbody>
              <tr><th scope="row">x</th>{trace.map((t, k) => <td key={k}>{t.x}</td>)}</tr>
              <tr><th scope="row">state after</th>{trace.map((t, k) => <td key={k}>{fsm.states[t.to].name}</td>)}</tr>
              <tr className="lb-z"><th scope="row">z</th>{trace.map((t, k) => <td key={k} className={t.z ? 'on' : ''}>{t.z}</td>)}</tr>
            </tbody></table></div>}
        </section>
        <section className="tl dt-glass lb-table" aria-label="State table">
          <h2>State table</h2>
          <div className="lb-seg lb-light" role="group" aria-label="Machine type">{['mealy', 'moore'].map(t => <button key={t} type="button" aria-pressed={fsm.type === t} onClick={() => put({ ...fsm, type: t })}>{t === 'mealy' ? 'Mealy' : 'Moore'}</button>)}</div>
          <div className="lb-scroll"><table>
            <thead><tr><th scope="col">State</th><th scope="col">x = 0</th><th scope="col">x = 1</th>{fsm.type === 'moore' && <th scope="col">z</th>}<th><span className="lb-sr">Remove</span></th></tr></thead>
            <tbody>{fsm.states.map((s, i) => (
              <tr key={i} className={i === now ? 'is-now' : ''}>
                <td><input value={s.name} maxLength={10} aria-label={`Name of state ${i + 1}`} spellCheck="false" onChange={e => edit(i, { name: e.target.value.trim() })} />{i === 0 && <small>reset</small>}</td>
                {[0, 1].map(b => <td key={b}><div>
                  <select value={s.next[b]} aria-label={`${s.name}, x = ${b}: next state`} onChange={e => edit(i, { next: swap(s.next, b, Number(e.target.value)) })}>{fsm.states.map((o, k) => <option key={k} value={k}>{o.name}</option>)}</select>
                  {fsm.type === 'mealy' && <button type="button" className="lb-out" aria-label={`${s.name}, x = ${b}: output ${s.out[b]}`} aria-pressed={!!s.out[b]} onClick={() => edit(i, { out: swap(s.out, b, 1 - s.out[b]) })}>{s.out[b]}</button>}
                </div></td>)}
                {fsm.type === 'moore' && <td><button type="button" className="lb-out" aria-label={`${s.name}: output ${s.z}`} aria-pressed={!!s.z} onClick={() => edit(i, { z: 1 - s.z })}>{s.z}</button></td>}
                <td>{i > 0 && <button type="button" className="lb-x" aria-label={`Remove ${s.name}`} onClick={() => drop(i)}>×</button>}</td>
              </tr>))}</tbody>
          </table></div>
          <div className="dt-acts"><button type="button" className="dt-btn" disabled={fsm.states.length >= MAX_STATES} onClick={add}>Add a state</button>{fsm.states.length >= MAX_STATES && <span className="lb-small">{MAX_STATES} is the most here.</span>}</div>
          {error ? <p className="lb-said lb-no" role="status">{error}</p> : lost.length > 0 && <p className="lb-said lb-near" role="status">{lost.join(', ')} cannot be reached from {fsm.states[0].name}.</p>}
        </section>
        {!error && <div className="lb-code">
          <div className="lb-seg lb-light" role="group" aria-label="State encoding">{[['binary', 'Binary encoding'], ['onehot', 'One-hot encoding']].map(([k, t]) => <button key={k} type="button" aria-pressed={encoding === k} onClick={() => setEncoding(k)}>{t}</button>)}</div>
          <Code title="State machine" make={fsmVerilog(fsm, encoding, bits)} />
          <p className="tl-note">The testbench that opens with Try it sends {bits ? 'the bits you entered' : 'ten sample bits'} and compares z with this page.</p>
        </div>}
      </div>
    </>
  )
}

function Diagram({ fsm, now, last }) {
  const n = fsm.states.length, W = 640, H = n > 2 ? 440 : 260, R = 31
  const pos = fsm.states.map((_, i) => { const a = Math.PI + (2 * Math.PI * i) / n; return n === 1 ? [W / 2, H / 2 + 20] : [W / 2 + Math.cos(a) * (n > 2 ? 225 : 150), H / 2 + 6 + Math.sin(a) * (n > 2 ? 140 : 0)] })
  const edges = fsm.states.flatMap((s, i) => {
    const lab = b => (fsm.type === 'mealy' ? `${b}/${s.out[b]}` : String(b))
    return s.next[0] === s.next[1] ? [{ i, j: s.next[0], text: `${lab(0)}, ${lab(1)}`, bits: [0, 1] }] : [0, 1].map(b => ({ i, j: s.next[b], text: lab(b), bits: [b] }))
  })
  return (
    <svg className="fs" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`State diagram with ${n} states. ${edges.map(e => `${fsm.states[e.i].name} to ${fsm.states[e.j].name} on ${e.text}`).join('; ')}`}>
      <defs>{['', '-on'].map(k => <marker key={k} id={`fs-arrow${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path className={`fs-tip${k}`} d="M0 0L10 5L0 10z" /></marker>)}</defs>
      {edges.map((e, k) => {
        const [x1, y1] = pos[e.i], [x2, y2] = pos[e.j]
        const hot = !!last && last.from === e.i && last.to === e.j && e.bits.includes(last.x)
        let d, tx, ty
        if (e.i === e.j) {
          let ux = x1 - W / 2, uy = y1 - (H / 2 + 6)
          if (n <= 2) { ux = 0; uy = -1 }                    // two states sit side by side, so their loops go up
          const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l
          const turn = (a, r) => [x1 + r * (ux * Math.cos(a) - uy * Math.sin(a)), y1 + r * (ux * Math.sin(a) + uy * Math.cos(a))]
          const [p, q, c1, c2] = [turn(-.45, R), turn(.45, R + 2), turn(-.55, R + 48), turn(.55, R + 48)]
          d = `M${p}C${c1} ${c2} ${q}`; [tx, ty] = turn(0, R + 50)
        } else {
          const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), bend = Math.min(46, len * .17)
          const cx = (x1 + x2) / 2 + (dy / len) * bend, cy = (y1 + y2) / 2 - (dx / len) * bend
          const trim = (x, y, r) => { const l = Math.hypot(cx - x, cy - y); return [x + (cx - x) / l * r, y + (cy - y) / l * r] }
          const p = trim(x1, y1, R), q = trim(x2, y2, R + 2)
          // The label sits nearer to where the arrow starts, so labels of crossing arrows stay apart
          const t = .4, mix = (a, c, b) => (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b
          d = `M${p}Q${cx} ${cy} ${q}`; tx = mix(p[0], cx, q[0]); ty = mix(p[1], cy, q[1])
        }
        return <g key={k} className={hot ? 'fs-on' : ''}><path className="fs-e" d={d} markerEnd={`url(#fs-arrow${hot ? '-on' : ''})`} /><text className="fs-l" x={tx} y={ty + 5}>{e.text}</text></g>
      })}
      {fsm.states.map((s, i) => (
        <g key={i} className={i === now ? 'fs-now' : ''}>
          <circle cx={pos[i][0]} cy={pos[i][1]} r={R} />{i === 0 && <circle className="fs-r" cx={pos[i][0]} cy={pos[i][1]} r={R - 4} />}
          <text className="fs-n" x={pos[i][0]} y={pos[i][1] + (fsm.type === 'moore' ? 0 : 5)} style={{ fontSize: s.name.length > 6 ? 10 : 13 }}>{s.name}</text>
          {fsm.type === 'moore' && <text className="fs-z" x={pos[i][0]} y={pos[i][1] + 17}>{s.z}</text>}
        </g>
      ))}
    </svg>
  )
}

// ---------- CMOS ----------
function Cmos() {
  const [text, setText] = useState('(A & B) | C')
  const [val, setVal] = useState({ A: 1, B: 0, C: 0, D: 0 })
  const [sizes, setSizes] = useState(false)
  let tree, error = ''
  try { tree = parse(text) } catch (e) { error = e.message }
  // While something half-typed is in the field, the last complete gate stays on screen
  const [shown, setShown] = useState(() => parse('(A & B) | C'))
  if (tree && show(tree) !== show(shown)) setShown(tree)
  const t = tree || shown
  const ins = inputs(t), y = output(t, val)
  const rows = Array.from({ length: 2 ** ins.length }, (_, k) => Object.fromEntries(ins.map((v, i) => [v, (k >> (ins.length - 1 - i)) & 1])))

  return (
    <div className="lb-two">
      <section className="lb-panel" aria-label="Transistors">
        <div className="lb-row">
          {ins.map(v => <button key={v} type="button" className="lb-ghost lb-in" aria-pressed={val[v] === 1} onClick={() => setVal(o => ({ ...o, [v]: 1 - o[v] }))}>{v} = {val[v]}</button>)}
          <label className="lb-check"><input type="checkbox" checked={sizes} onChange={e => setSizes(e.target.checked)} /><span>Show transistor widths</span></label>
        </div>
        <Gate t={t} val={val} y={y} sizes={sizes} />
        <p className="lb-hint" aria-live="polite">{y ? 'The PMOS network on top conducts, so Y is connected to the supply: Y = 1.' : 'The NMOS network at the bottom conducts, so Y is connected to ground: Y = 0.'} The other network is off, so no current flows from supply to ground.</p>
      </section>
      <div className="lb-side">
        <section className="tl dt-glass">
          <h2>Pick a gate</h2>
          <div className="dt-acts">{GATES.map(([name, e]) => <button key={name} type="button" className={'dt-btn' + (show(parse(e)) === show(t) ? ' dt-on' : '')} aria-pressed={show(parse(e)) === show(t)} onClick={() => setText(e)}>{name}</button>)}</div>
          <div className="tl-in lb-one"><label><span>Or write your own: Y = NOT of</span><input value={text} spellCheck="false" autoComplete="off" aria-invalid={!!error} onChange={e => setText(e.target.value)} /></label></div>
          {error && <p className="lb-said lb-no" role="status">{error}</p>}
          <dl className="tl-out">
            <div><dt>Transistors</dt><dd>{leaves(t).length * 2}</dd></div>
            {ins.map(v => <div key={v}><dt>Logical effort of {v}</dt><dd>{fraction(effort(t, v))}</dd></div>)}
          </dl>
          <p className="tl-note">Logical effort compares an input with that of an inverter, which is 1. The widths make the worst path as strong as an inverter with NMOS 1 and PMOS 2.</p>
        </section>
        <section className="tl dt-glass">
          <h2>Truth table</h2>
          <div className="lb-scroll"><table className="lb-truth"><thead><tr>{ins.map(v => <th key={v} scope="col">{v}</th>)}<th scope="col">Y</th><th><span className="lb-sr">Choose</span></th></tr></thead>
            <tbody>{rows.map((r, k) => { const here = ins.every(v => r[v] === val[v]); return <tr key={k} className={here ? 'is-now' : ''}>{ins.map(v => <td key={v}>{r[v]}</td>)}<td><b>{output(t, r)}</b></td><td><button type="button" className="dbx-link" aria-label={`Set ${ins.map(v => `${v} ${r[v]}`).join(', ')}`} disabled={here} onClick={() => setVal(o => ({ ...o, ...r }))}>{here ? 'Shown' : 'Show'}</button></td></tr> })}</tbody></table></div>
        </section>
      </div>
      <div className="lb-code"><Code title="CMOS gate, switch level" make={cmosVerilog(t)} /></div>
    </div>
  )
}

function Gate({ t, val, y, sizes }) {
  const up = dual(t), pOn = v => val[v] === 0, nOn = v => val[v] === 1
  const a = place(up, pOn), b = place(t, nOn)
  const w = Math.max(a.w, b.w), pad = 40, W = w + pad * 2 + 60, mid = pad + w / 2
  const top = 44, yLine = top + a.h + 22, low = yLine + 22, H = low + b.h + 50
  const net = (n, x, yy, kind, wide) => (
    <g transform={`translate(${x} ${yy})`}>
      {n.wires.map((s, i) => !s.hot && <path key={i} className="cg-w" d={s.d} />)}
      {n.wires.map((s, i) => s.hot && <path key={i} className="cg-w cg-hot" d={s.d} />)}
      {n.parts.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`} className={(p.on ? 'cg-on' : 'cg-off') + (p.hot ? ' cg-live' : '')}>
          <path className="cg-w" d="M0 0V16H-12M-12 46H0V62" /><path className="cg-ch" d="M-12 11V51" /><path className="cg-g" d={`M-19 15V47M${kind === 'p' ? -29 : -19} 31H-34`} />
          {kind === 'p' && <circle className="cg-b" cx="-24.5" cy="31" r="4.2" />}
          <text className="cg-v" x="-41" y="36">{p.v}</text>{sizes && <text className="cg-s" x="7" y="36">{wide[i]}</text>}
        </g>
      ))}
    </g>
  )
  return (
    <svg className="cg" viewBox={`0 0 ${W} ${H}`} style={{ maxHeight: 500 }} role="img" aria-label={`CMOS gate, Y = NOT(${show(t)}). ${conducts(t, nOn) ? 'Pull-down' : 'Pull-up'} network conducts, Y is ${y}.`}>
      <path className="cg-rail" d={`M${mid - 60} 22H${mid + 60}`} /><text className="cg-r" x={mid + 68} y="27">VDD</text>
      <path className={'cg-w' + (y ? ' cg-hot' : '')} d={`M${mid} 22V${top}M${mid} ${top + a.h}V${yLine}`} />
      <path className={'cg-w' + (y ? '' : ' cg-hot')} d={`M${mid} ${yLine}V${low}M${mid} ${low + b.h}V${H - 24}`} />
      <path className="cg-w cg-hot" d={`M${mid} ${yLine}H${W - 44}`} /><circle className="cg-dot" cx={mid} cy={yLine} r="4" />
      <circle className={y ? 'cg-led on' : 'cg-led'} cx={W - 34} cy={yLine} r="9" /><text className="cg-y" x={W - 34} y={yLine - 17}>Y = {y}</text>
      <path className="cg-rail" d={`M${mid - 26} ${H - 24}h52M${mid - 16} ${H - 17}h32M${mid - 7} ${H - 10}h14`} /><text className="cg-r" x={mid + 34} y={H - 14}>GND</text>
      {net(a, mid - a.w / 2, top, 'p', widths(up, 2))}{net(b, mid - b.w / 2, low, 'n', widths(t, 1))}
    </svg>
  )
}

// Draws a small timing diagram. Each column is one clock: inputs change at its start, outputs at the rising edge in its middle.
const W = 44, H = 24, GAP = 16, LEFT = 46

function line(values, y, shift) {
  let d = ''
  values.forEach((v, k) => {
    const x = LEFT + k * W + (k ? shift : 0), top = y + (v === '1' ? 0 : H)
    d += k ? ` L${x} ${top}` : `M${x} ${top}`
    d += ` L${LEFT + (k + 1) * W + (k === values.length - 1 ? 0 : shift)} ${top}`
  })
  return d
}

export default function Wave({ wave }) {
  const rows = [...Object.entries(wave.in).map(([name, v]) => ({ name, v: [...v], shift: 0 })),
    ...Object.entries(wave.out).map(([name, v]) => ({ name, v: [...v].map(String), out: true, bus: typeof v !== 'string', shift: wave.clk ? W / 2 : 0 }))]
  const n = rows[0].v.length, first = wave.clk ? 1 : 0
  const w = LEFT + n * W + 8, h = (rows.length + first) * (H + GAP) + 18
  const y = i => 10 + i * (H + GAP)
  // An output has no known value before the first clock edge, so its line starts there
  const label = rows.map(r => `${r.name} is ${r.v.join(', ')}`).join('; ')
  return (
    <figure className="wv">
      <div className="wv-scroll" tabIndex={0} role="group" aria-label="Waveform">
        <svg viewBox={`0 0 ${w} ${h}`} style={{ maxWidth: w, minWidth: w * .72 }} role="img" aria-label={`${n} ${wave.clk ? 'clocks' : 'steps'}: ${label}`}>
          {Array.from({ length: n }, (_, k) => <line key={k} className="wv-grid" x1={LEFT + k * W + (first ? W / 2 : 0)} x2={LEFT + k * W + (first ? W / 2 : 0)} y1="4" y2={h - 16} />)}
          {wave.clk && <>
            <text x="4" y={y(0) + 17}>clk</text>
            <path className="wv-clk" d={Array.from({ length: n }, (_, k) => `${k ? 'L' : 'M'}${LEFT + k * W} ${y(0) + H} h${W / 2} v${-H} h${W / 2} v${H}`).join(' ')} />
          </>}
          {rows.map((r, i) => (
            <g key={r.name} className={r.out ? 'wv-out' : ''}>
              <text x="4" y={y(i + first) + 17}>{r.name}</text>
              {r.bus ? r.v.map((v, k) => {
                const x = LEFT + k * W + r.shift, end = Math.min(x + W, LEFT + n * W), t = y(i + first)
                return <g key={k}><path className="wv-line" d={`M${x} ${t + H / 2} L${x + 4} ${t} H${end - 4} L${end} ${t + H / 2} L${end - 4} ${t + H} H${x + 4} Z`} /><text className="wv-val" x={(x + end) / 2} y={t + 17}>{v}</text></g>
              }) : r.shift
                ? <path className="wv-line" d={line(r.v, y(i + first), r.shift).replace(/^M\S+/, `M${LEFT + r.shift}`)} />
                : <path className="wv-line" d={line(r.v, y(i + first), 0)} />}
            </g>
          ))}
          {Array.from({ length: n }, (_, k) => <text key={k} className="wv-n" x={LEFT + k * W + W / 2} y={h - 3}>{k + 1}</text>)}
        </svg>
      </div>
      <figcaption>{wave.clk ? 'Dotted lines are rising clock edges. The coloured line is the output you have to build.' : 'Eight steps in time. The coloured line is the output you have to build.'}</figcaption>
    </figure>
  )
}

// A static CMOS gate Y = NOT(expression). The expression gives the NMOS network; the PMOS network is its dual.
//   leaf { v: 'A' }   series { op: 's', kids }   parallel { op: 'p', kids }
export const VARS = ['A', 'B', 'C', 'D']
export const GATES = [
  ['Inverter', 'A'], ['NAND2', 'A & B'], ['NOR2', 'A | B'], ['NAND3', 'A & B & C'], ['NOR3', 'A | B | C'], ['AOI21', '(A & B) | C'], ['OAI21', '(A | B) & C'], ['AOI22', '(A & B) | (C & D)'],
]
export const MAX_LEAVES = 6

/** Reads A & B | C with brackets. Throws an Error with a message for the learner. */
export function parse(text) {
  const tokens = text.toUpperCase().replace(/\s+/g, '').replace(/&&/g, '&').replace(/\|\|/g, '|').replace(/[.*·]/g, '&').replace(/\+/g, '|').split('')
  let i = 0, leaves = 0
  if (!tokens.length) throw new Error('Write an expression, such as (A & B) | C.')
  const merge = (op, kids) => (kids.length === 1 ? kids[0] : { op, kids: kids.flatMap(k => (k.op === op ? k.kids : [k])) })
  const or = () => { const k = [and()]; while (tokens[i] === '|') { i++; k.push(and()) } return merge('p', k) }
  const and = () => { const k = [atom()]; while (tokens[i] === '&') { i++; k.push(atom()) } return merge('s', k) }
  const atom = () => {
    const t = tokens[i++]
    if (t === '(') { const e = or(); if (tokens[i++] !== ')') throw new Error('A closing bracket is missing.'); return e }
    if (VARS.includes(t)) { leaves++; return { v: t } }
    if (t === '~' || t === '!' || t === '\'') throw new Error('Leave out NOT. A single CMOS gate inverts its result, so only plain inputs are possible here.')
    if (t && /[A-Z0-9]/.test(t)) throw new Error('Use the inputs A, B, C and D.')
    throw new Error('Something is missing next to & or |.')
  }
  const tree = or()
  if (i < tokens.length) throw new Error(VARS.includes(tokens[i]) || tokens[i] === '(' ? 'Write & or | between two inputs.' : `“${tokens[i]}” does not belong here.`)
  if (leaves > MAX_LEAVES) throw new Error(`That needs more than ${MAX_LEAVES} transistors on each side. Real designs split such a gate into smaller ones.`)
  return tree
}

export const dual = t => (t.v ? t : { op: t.op === 's' ? 'p' : 's', kids: t.kids.map(dual) })
export const leaves = t => (t.v ? [t] : t.kids.flatMap(leaves))
export const inputs = t => VARS.filter(v => leaves(t).some(l => l.v === v))
/** Does this network connect its two ends? on(v) tells if a transistor with gate v conducts. */
export const conducts = (t, on) => (t.v ? on(t.v) : t.op === 's' ? t.kids.every(k => conducts(k, on)) : t.kids.some(k => conducts(k, on)))
export const output = (t, val) => (conducts(t, v => val[v] === 1) ? 0 : 1)
export const show = (t, top = true) => (t.v ? t.v : (x => (top ? x : `(${x})`))(t.kids.map(k => show(k, false)).join(t.op === 's' ? ' & ' : ' | ')))

const depth = t => (t.v ? 1 : t.op === 's' ? t.kids.reduce((a, k) => a + depth(k), 0) : Math.max(...t.kids.map(depth)))
/** Width of each transistor, in order, so that the worst path is as strong as in an inverter with NMOS 1 and PMOS 2. */
export function widths(t, unit) {
  const go = (x, others) => (x.v ? [(others + 1) * unit] : x.op === 'p' ? x.kids.flatMap(k => go(k, others)) : x.kids.flatMap((k, i) => go(k, others + x.kids.reduce((a, o, j) => a + (j === i ? 0 : depth(o)), 0))))
  return go(t, 0)
}
/** Logical effort of one input: its gate width compared with the 3 units of the inverter. */
export function effort(t, v) {
  const sum = (net, unit) => { const w = widths(net, unit); return leaves(net).reduce((a, l, i) => a + (l.v === v ? w[i] : 0), 0) }
  return (sum(t, 1) + sum(dual(t), 2)) / 3
}
export const fraction = x => (Number.isInteger(x) ? String(x) : `${Math.round(x * 3)}/3`)

/** Places the network. Returns { w, h, parts: transistors, wires }, ready to draw. x is the middle of a transistor. */
const TW = 92, TH = 62
export function place(t, on, x0 = 0, y0 = 0, live = true) {
  const size = n => (n.v ? [TW, TH] : n.op === 's'
    ? n.kids.map(size).reduce(([w, h], [a, b]) => [Math.max(w, a), h + b], [0, 0])
    : n.kids.map(size).reduce(([w, h], [a, b]) => [w + a, Math.max(h, b)], [0, 0]))
  const parts = [], wires = []
  // live: current could flow here, because everything around this piece conducts
  const put = (n, x, y, w, h, isLive) => {
    const hot = isLive && conducts(n, on), mid = x + w / 2
    if (n.v) {
      const top = y + (h - TH) / 2
      parts.push({ v: n.v, x: mid, y: top, on: on(n.v), hot })
      if (h > TH) wires.push({ d: `M${mid} ${y}V${top}M${mid} ${top + TH}V${y + h}`, hot })
    } else if (n.op === 's') {
      const natural = size(n)[1], extra = (h - natural) / n.kids.length
      let at = y
      for (const k of n.kids) { const kh = size(k)[1] + extra; put(k, x, at, w, kh, hot); at += kh }
    } else {
      const total = size(n)[0], gap = (w - total) / 2, mids = []
      let at = x + gap
      for (const k of n.kids) { const [kw] = size(k); put(k, at, y, kw, h, hot); mids.push([at + kw / 2, hot && conducts(k, on)]); at += kw }
      for (const yy of [y, y + h]) {
        wires.push({ d: `M${mids[0][0]} ${yy}H${mids.at(-1)[0]}`, hot: false })
        for (const [m, h2] of mids) if (h2) wires.push({ d: `M${mid} ${yy}H${m}`, hot: true })
      }
    }
  }
  const [w, h] = size(t)
  put(t, x0, y0, w, h, live)
  return { w, h, parts, wires }
}

/** Switch-level Verilog, with a testbench that compares it with the Boolean equation. */
export function cmosVerilog(t) {
  const ins = inputs(t), lines = [], nets = []
  let id = 0, net = 0
  const emit = (n, kind, a, b) => {
    if (n.v) { lines.push(`    ${kind} m${++id} (${a}, ${b}, ${n.v});`); return }
    if (n.op === 'p') { n.kids.forEach(k => emit(k, kind, a, b)); return }
    let from = a
    n.kids.forEach((k, i) => { let to = b; if (i < n.kids.length - 1) { to = `n${++net}`; nets.push(to) } emit(k, kind, from, to); from = to })
  }
  lines.push('    // pull-up network: PMOS, on when the gate is 0'); emit(dual(t), 'pmos', 'Y', 'vdd')
  lines.push('', '    // pull-down network: NMOS, on when the gate is 1'); emit(t, 'nmos', 'Y', 'gnd')
  const design = `// ${leaves(t).length * 2} transistors: Y = ~(${show(t)}).  nmos / pmos (drain, source, gate)
module cmos_gate (
    input  ${ins.join(', ')},
    output Y
);
    supply1 vdd;
    supply0 gnd;
${nets.length ? `    wire ${nets.join(', ')};\n` : ''}
${lines.join('\n')}
endmodule
`
  const n = ins.length
  const tb = `\`timescale 1ns/1ps
module tb;
    reg  ${ins.join(', ')};
    wire Y;
    integer i, bad;

    cmos_gate dut (${ins.map(v => `.${v}(${v})`).join(', ')}, .Y(Y));

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
        bad = 0;
        for (i = 0; i < ${2 ** n}; i = i + 1) begin
            {${ins.join(', ')}} = i[${n - 1}:0]; #10;
            $display("${ins.join('')}=%b  Y=%b", i[${n - 1}:0], Y);
            if (Y !== ~(${show(t)})) bad = bad + 1;
        end
        if (bad) $display("FAILED: %0d wrong rows", bad); else $display("PASS");
        $finish;
    end
endmodule
`
  return { design, tb }
}

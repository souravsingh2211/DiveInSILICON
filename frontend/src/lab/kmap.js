// Minimises a truth table of 2 to 4 inputs. A cell is 0, 1 or 'x' (don't care).
export const NAMES = ['A', 'B', 'C', 'D']
const GRAY = [0, 1, 3, 2]
const ones = v => { let c = 0; for (; v; v &= v - 1) c++; return c }

/** Rows and columns of the map in Gray order, with the minterm number of each cell. */
export function layout(n) {
  const rowBits = n === 4 ? 2 : 1, colBits = n - rowBits
  const seq = bits => (bits === 1 ? [0, 1] : GRAY)
  const label = (v, bits) => v.toString(2).padStart(bits, '0')
  return {
    rowVars: NAMES.slice(0, rowBits).join(''), colVars: NAMES.slice(rowBits, n).join(''),
    rows: seq(rowBits).map(r => ({ label: label(r, rowBits), cells: seq(colBits).map(c => (r << colBits) | c) })),
    cols: seq(colBits).map(c => label(c, colBits)),
  }
}

// An implicant is { value, mask }: the bits set in mask are the ones that do not matter.
const covers = (p, m) => (m & ~p.mask) === p.value

function primes(terms) {
  let level = new Map(terms.map(m => [`${m}/0`, { value: m, mask: 0 }]))
  const out = []
  while (level.size) {
    const used = new Set(), next = new Map(), list = [...level.values()]
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = a.value ^ b.value
      if (a.mask !== b.mask || ones(d) !== 1) continue
      const p = { value: a.value & b.value, mask: a.mask | d }
      next.set(`${p.value}/${p.mask}`, p)
      used.add(a); used.add(b)
    }
    out.push(...list.filter(p => !used.has(p)))
    level = next
  }
  return out
}

// Fewest groups, and among those the fewest literals. The maps are small, so a full search is quick.
function cover(need, all, n) {
  const cost = p => n - ones(p.mask)
  let best = null, bestCost = Infinity
  const go = (left, chosen, c) => {
    if (c >= bestCost) return
    if (!left.length) { best = chosen; bestCost = c; return }
    const options = left.map(m => all.filter(p => covers(p, m)))
    const pick = options.reduce((a, b) => (b.length < a.length ? b : a))
    for (const p of [...pick].sort((a, b) => cost(a) - cost(b))) go(left.filter(m => !covers(p, m)), [...chosen, p], c + 100 + cost(p))
  }
  go(need, [], 0)
  return best
}

const literals = (p, n) => NAMES.slice(0, n).map((name, i) => {
  const bit = 1 << (n - 1 - i)
  return p.mask & bit ? null : { name, on: !!(p.value & bit) }
}).filter(Boolean)

/** form 'sop' groups the ones, 'pos' groups the zeros. */
export function minimise(cells, form = 'sop') {
  const n = Math.log2(cells.length), want = form === 'sop' ? 1 : 0
  const need = cells.flatMap((v, m) => (v === want ? [m] : []))
  const free = cells.flatMap((v, m) => (v === 'x' ? [m] : []))
  const groups = need.length ? cover(need, primes([...need, ...free]), n) : []
  const terms = groups.map(p => {
    const lits = literals(p, n)
    const math = form === 'sop' ? lits.map(l => l.name + (l.on ? '' : '’')).join('') : `(${lits.map(l => l.name + (l.on ? '’' : '')).join(' + ')})`
    const inv = l => (form === 'sop' ? !l.on : l.on)
    const code = lits.map(l => (inv(l) ? '~' : '') + l.name.toLowerCase()).join(form === 'sop' ? ' & ' : ' | ')
    return { cells: cells.map((_, m) => m).filter(m => covers(p, m)), lits: lits.length, math, code: lits.length > 1 ? `(${code})` : code }
  })
  const all = terms.some(t => t.lits === 0)        // one group covers the whole map
  const constant = !need.length ? 1 - want : all ? want : null
  return {
    terms, constant,
    math: constant !== null ? String(constant) : terms.map(t => t.math).join(form === 'sop' ? ' + ' : ''),
    code: constant !== null ? `1'b${constant}` : terms.length === 1 ? terms[0].code.replace(/^\((.*)\)$/, '$1') : terms.map(t => t.code).join(form === 'sop' ? ' | ' : ' & '),
    literals: constant !== null ? 0 : terms.reduce((a, t) => a + t.lits, 0),
  }
}

/** Design and a testbench that tries every input. Don't-care inputs are not checked. */
export function kmapVerilog(cells, result) {
  const n = Math.log2(cells.length), ins = NAMES.slice(0, n).map(x => x.toLowerCase())
  const design = `module kmap_f (\n    input  ${ins.join(', ')},\n    output f\n);\n    assign f = ${result.code};\nendmodule\n`
  const bits = f => [...cells].reverse().map(f).join('')
  const tb = `\`timescale 1ns/1ps
module tb;
    reg  [${n - 1}:0] in;
    wire f;
    reg  [${cells.length - 1}:0] want  = ${cells.length}'b${bits(v => (v === 1 ? 1 : 0))};
    reg  [${cells.length - 1}:0] check = ${cells.length}'b${bits(v => (v === 'x' ? 0 : 1))};   // 0 = don't care
    integer i, bad;

    kmap_f dut (${ins.map((x, i) => `.${x}(in[${n - 1 - i}])`).join(', ')}, .f(f));

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
        bad = 0;
        for (i = 0; i < ${cells.length}; i = i + 1) begin
            in = i; #10;
            if (check[i] && f !== want[i]) begin
                bad = bad + 1;
                $display("${ins.join('')} = %b: f is %b, should be %b", in, f, want[i]);
            end
        end
        if (bad) $display("FAILED: %0d wrong rows", bad); else $display("PASS");
        $finish;
    end
endmodule
`
  return { design, tb }
}

/** '1, 3, 7' to minterm numbers. null when something in it is not a minterm of this map. */
export function readList(text, size) {
  const parts = text.split(/[\s,]+/).filter(Boolean)
  const nums = parts.map(Number)
  return parts.every((p, i) => /^\d+$/.test(p) && nums[i] < size) ? [...new Set(nums)] : null
}

/** Reads a learner's answer such as A'B + C(D + ~A). Returns { out, literals } or throws an Error to show. */
export function readAnswer(text, n) {
  const s = text.toUpperCase().replace(/[’′`]/g, "'").replace(/&&?|[.*·]/g, '&').replace(/\|\|?/g, '+').replace(/!/g, '~').replace(/\s+/g, '')
  const names = NAMES.slice(0, n)
  let i = 0, lits = 0
  const post = f => { while (s[i] === "'") { i++; const g = f; f = m => 1 - g(m) } return f }
  const atom = () => {
    const t = s[i++]
    if (t === '~') { const f = atom(); return m => 1 - f(m) }
    if (t === '(') { const f = or(); if (s[i++] !== ')') throw new Error('A closing bracket is missing.'); return post(f) }
    if (t === '0' || t === '1') return post(() => Number(t))
    const at = names.indexOf(t)
    if (at < 0) throw new Error(t ? `“${t}” is not an input here. Use ${names.join(', ')}, for example A'B + C.` : 'The expression stops too early.')
    lits++
    return post(m => (m >> (n - 1 - at)) & 1)
  }
  const and = () => { let f = atom(); while (i < s.length && !'+)'.includes(s[i])) { if (s[i] === '&') i++; const a = f, b = atom(); f = m => a(m) & b(m) } return f }
  const or = () => { let f = and(); while (s[i] === '+') { i++; const a = f, b = and(); f = m => a(m) | b(m) } return f }
  if (!s) throw new Error("Write your answer first, for example A'B + C.")
  const f = or()
  if (i < s.length) throw new Error('There is a closing bracket too many.')
  return { out: Array.from({ length: 2 ** n }, (_, m) => f(m)), literals: lits }
}

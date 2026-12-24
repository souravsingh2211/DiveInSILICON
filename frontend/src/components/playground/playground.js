// Opens the small playground panel next to the page that is being read.
export const OPEN_PLAYGROUND = 'dis:open-playground'
/** pad = { title?, design?, tb?, designName?, tbName?, extras?: [[name, text]] }. Without a design, the panel keeps what it has. */
export const openPlayground = (pad = {}) => window.dispatchEvent(new CustomEvent(OPEN_PLAYGROUND, { detail: pad }))

export const isRtl = (lang, code) => /^(verilog|systemverilog|sv|v)$/i.test(lang || '') || (!lang && /\bmodule\s+\w+[\s\S]*\bendmodule\b/.test(code))

const TB_START = /^[ \t]*module\s+(?:tb\w*|\w+_tb|test\w*)\b/m

// A lesson keeps design and testbench in one block. The testbench is the module called tb...
function split(code) {
  const m = TB_START.exec(code)
  if (!m) return { design: code.trim() + '\n', tb: '' }
  let at = m.index
  const before = code.slice(0, at), lead = /(?:^[ \t]*(?:\/\/[^\n]*|`timescale[^\n]*)?\n)+$/m.exec(before)
  if (lead && lead.index > 0) at = lead.index    // comments and `timescale right above belong to the testbench
  const rest = code.slice(at), end = rest.indexOf('endmodule') + 'endmodule'.length
  const design = (code.slice(0, at) + rest.slice(end)).trim()
  return { design: (design || '// This example is only a testbench. See testbench.v.') + '\n', tb: rest.slice(0, end).trim() + '\n' }
}

// Simple random testbench for a design that comes without one.
function starterTestbench(design) {
  const m = /\bmodule\s+(\w+)\s*(?:#\s*\([\s\S]*?\)\s*)?\(([\s\S]*?)\)\s*;/.exec(design.replace(/\/\/[^\n]*/g, ''))
  if (!m || !/\b(input|output)\b/.test(m[2])) return ''
  let dir = '', range = ''
  const ports = m[2].split(',').map(p => {
    const d = /\b(input|output|inout)\b/.exec(p), r = /\[[^\]]+\]/.exec(p)
    if (d) { dir = d[1]; range = r ? r[0] : '' } else if (r) range = r[0]
    return { dir, range, name: (/(\w+)\s*$/.exec(p) || [])[1] }
  })
  if (ports.some(p => !p.name || p.dir === 'inout' || /[A-Z_]{2,}/.test(p.range))) return ''
  const clk = ports.find(p => p.dir === 'input' && /^(clk|clock)/i.test(p.name)), rst = ports.find(p => p.dir === 'input' && /^(a?rst|reset)/i.test(p.name))
  const low = rst && /(_?n|_b)$/i.test(rst.name.replace(/^a?rst|^reset/i, '')), data = ports.filter(p => p.dir === 'input' && p !== clk && p !== rst)
  const decl = p => `    ${p.dir === 'input' ? 'reg ' : 'wire'} ${p.range ? p.range + ' ' : ''}${p.name}${p === clk ? ' = 0' : p === rst ? ` = ${low ? 0 : 1}` : ''};`
  const drive = data.map(p => `${p.name} = $random;`).join(' ')
  return `\`timescale 1ns/1ps
// Starter testbench: random inputs. Change it to test what you care about.
module tb;
${ports.map(decl).join('\n')}

    ${m[1]} dut (${ports.map(p => `.${p.name}(${p.name})`).join(', ')});
${clk ? `    always #5 ${clk.name} = ~${clk.name};\n` : ''}
    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
        $monitor("%0t  ${ports.filter(p => p !== clk).map(p => p.name + '=%h').join(' ')}", $time, ${ports.filter(p => p !== clk).map(p => p.name).join(', ')});
${data.length ? '        ' + drive + '\n' : ''}${rst ? `        #22 ${rst.name} = ${low ? 1 : 0};\n` : ''}        repeat (20) begin ${clk ? `@(negedge ${clk.name});` : '#10;'} ${drive} end
        #10 $finish;
    end
endmodule
`
}

/** Splits a code block into what the two editor tabs need. */
export function toPad(code, title) {
  const { design, tb } = split(code)
  return { title, design, tb: tb || starterTestbench(design) }
}

const b64 = text => {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
/** The part after # that the simulator reads (see loadFromHash in public/simulator/index.html). */
export function padHash(pad) {
  const q = new URLSearchParams({ g: '2012', d: b64(pad.design || ''), t: b64(pad.tb || '') })
  if (pad.designName) q.set('dn', pad.designName)
  if (pad.tbName) q.set('tn', pad.tbName)
  if (pad.extras?.length) q.set('f', b64(JSON.stringify(pad.extras)))
  return q.toString()
}

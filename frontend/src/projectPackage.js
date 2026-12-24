// Project packages: source files live in /project-packages/<id>/, described by project.json.
// The README, parts list and build scripts of the download are made here from the same data the page shows.
const metas = import.meta.glob('/project-packages/*/project.json', { import: 'default' })
const sources = import.meta.glob(['/project-packages/**/*', '!**/project.json', '!**/__pycache__/**', '!**/build/**'], { query: '?raw', import: 'default' })

export const hasPackage = id => !!metas[`/project-packages/${id}/project.json`]
const base = p => p.split('/').pop()

/** Loads one project: its description plus every file as { path: text }. */
export async function loadPackage(id) {
  const root = `/project-packages/${id}/`
  const meta = await metas[root + 'project.json']()
  const wanted = Object.keys(sources).filter(p => p.startsWith(root)).map(p => [p.slice(root.length), p])
    .concat((meta.common || []).map(n => ['common/' + n, '/project-packages/common/' + n]))
  const texts = await Promise.all(wanted.map(([, p]) => sources[p]()))
  const found = Object.fromEntries(wanted.map(([name], i) => [name, texts[i].replace(/\r\n/g, '\n')]))
  // the order of the description comes first, then anything it forgot
  const order = [...Object.keys(meta.files).filter(f => f in found), ...Object.keys(found).filter(f => !(f in meta.files))]
  // Verilog headers are included by path, so they are kept apart from data files
  const data = (meta.data || []).filter(f => !/\.s?vh$/.test(f))
  const how = 'On the computer, run `vivado -mode batch -source build.tcl` in the unzipped folder. It writes `build/top.bit`, the file you load with Hardware Manager in Vivado when a step below says to program the board.'
  const board = meta.top && !meta.board.some(b => b.includes('build.tcl')) ? [how, ...meta.board] : meta.board
  return { ...meta, id, data, board, sources: Object.fromEntries(order.map(f => [f, found[f]])) }
}

/** What the playground needs to simulate the project. */
export function packagePad(p, title) {
  const join = list => list.map(f => p.sources[f].trim()).join('\n\n') + '\n'
  const headers = Object.keys(p.sources).filter(f => /^rtl\/.*\.s?vh$/.test(f))
  return { title, design: join(p.rtl), tb: join(p.tbFiles), extras: [...headers, ...p.data].map(f => [base(f), p.sources[f]]) }
}

const cell = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)

/** [[path, text]] of the whole download, inside one folder. */
export function packageFiles(p, title) {
  const headers = Object.keys(p.sources).filter(f => /^rtl\/.*\.s?vh$/.test(f)), dirs = [...new Set(headers.map(f => f.split('/').slice(0, -1).join('/')))]
  const sim = [...p.rtl, ...p.tbFiles], inc = dirs.map(d => `-I ${d} `).join(''), flag = `-g2012 ${inc}-o build/sim.vvp -s ${p.tb}`
  const commons = (p.common || []).map(n => 'common/' + n)
  const bom = [['No', 'Item', 'Specification', 'Quantity', 'Needed', 'Used for'], ...p.hardware.map((h, i) => [i + 1, h.item, h.spec, h.qty, h.need, h.use])].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
  const copy = p.data.map(f => `cp ${f} build/`), copyWin = p.data.map(f => `copy /Y ${f.replace(/\//g, '\\')} build\\ >nul`)
  const runDir = p.data.length ? 'build' : '.', out = p.data.length ? 'sim.vvp' : 'build/sim.vvp'
  const sh = ['#!/bin/sh', '# Simulates the project with Icarus Verilog. The waveform is written to dump.vcd.', 'set -e', 'cd "$(dirname "$0")"', 'mkdir -p build', ...copy, `iverilog ${flag} ${sim.join(' ')}`, `cd ${runDir}`, `vvp ${out}`, ''].join('\n')
  const bat = ['@echo off', 'rem Simulates the project with Icarus Verilog. The waveform is written to dump.vcd.', 'cd /d "%~dp0"', 'if not exist build mkdir build', ...copyWin, `iverilog ${flag} ${sim.join(' ')}`, 'if errorlevel 1 exit /b 1', `cd ${runDir}`, `vvp ${out}`, ''].join('\r\n')
  const code = [...p.rtl, ...p.fpga].map(f => p.sources[f]).join('\n'), mem = p.data.filter(f => code.includes(base(f)))   // data that the hardware itself reads
  const tcl = p.top && [
    '# Builds the bitstream for the Basys 3:  vivado -mode batch -source build.tcl',
    'file mkdir build', ...mem.map(f => `file copy -force ${f} ${base(f)}`),
    `read_verilog -sv {${[...commons, ...p.rtl, ...p.fpga].join(' ')}}`, ...mem.map(f => `read_mem ${base(f)}`), `read_xdc ${p.xdc}`,
    `synth_design -top ${p.top} -part xc7a35tcpg236-1${dirs.length ? ` -include_dirs {${dirs.join(' ')}}` : ''}`,
    'opt_design', 'place_design', 'route_design', 'report_timing_summary -file build/timing.txt', 'report_utilization -file build/utilization.txt', 'write_bitstream -force build/top.bit', '',
  ].join('\n')
  const md = [
    `# ${title}`, '', p.overview, '', '## Specification', '', ...p.spec.map(([k, v]) => `- **${k}:** ${v}`), '',
    '## Files', '', ...Object.keys(p.sources).map(f => `- \`${f}\`: ${p.files[f] || ''}`), '- `sim.sh`, `sim.bat`: run the simulation', ...(tcl ? ['- `build.tcl`: builds the FPGA bitstream in Vivado'] : []), '- `BOM.csv`: the parts list for a spreadsheet', '',
    '## Hardware', '', '| No | Item | Specification | Quantity | Needed | Used for |', '|---|---|---|---|---|---|', ...p.hardware.map((h, i) => `| ${i + 1} | ${h.item} | ${h.spec} | ${h.qty} | ${h.need} | ${h.use} |`), '',
    ...(p.wiring.length ? ['## Wiring', '', ...p.wiring.map(([a, b]) => `- ${a} to ${b}`), ''] : []),
    '## Software', '', ...p.software.map(s => `- **${s.name}:** ${s.use}`), '',
    '## Simulate', '', 'Linux or macOS: `sh sim.sh`. Windows: double-click `sim.bat` or run it in a terminal.', '', 'Expected result:', '', '```text', p.expected, '```', '',
    '## Run on the board', '', ...p.board.map((s, i) => `${i + 1}. ${s}`), '', '## Limits', '', p.limits, '', '## Ideas to extend it', '', ...p.extend.map(s => `- ${s}`), '',
  ].join('\n')
  return [['README.md', md], ['BOM.csv', '\ufeff' + bom], ['sim.sh', sh], ['sim.bat', bat], ...(tcl ? [['build.tcl', tcl]] : []), ...Object.entries(p.sources)].map(([f, t]) => [`${p.id.replace(/^p-/, '')}/${f}`, t])
}

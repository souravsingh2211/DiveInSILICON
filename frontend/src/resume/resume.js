// A resume is kept only in this browser. Lists of lines (bullets, certificates) are plain text with one line per entry.
const STORE = 'dis_resume'
export const BLANK = {
  name: '', headline: '', email: '', phone: '', place: '', links: '', summary: '',
  skills: [{ label: 'Languages', text: '' }, { label: 'Tools', text: '' }, { label: 'Concepts', text: '' }],
  projects: [], work: [], education: [{ title: '', org: '', when: '', note: '' }], certs: '', extra: '',
}
const LISTS = { skills: ['label', 'text'], projects: ['title', 'tools', 'when', 'points'], work: ['title', 'org', 'when', 'points'], education: ['title', 'org', 'when', 'note'] }
export const blankRow = kind => Object.fromEntries(LISTS[kind].map(k => [k, '']))
export const lines = t => t.split('\n').map(s => s.replace(/^[\s•*-]+/, '').trim()).filter(Boolean)

// Reads whatever is stored into the shape above, so an old or broken entry cannot crash the page
function tidy(v) {
  const str = x => (typeof x === 'string' ? x : '')
  const out = Object.fromEntries(Object.entries(BLANK).map(([k, d]) => [k, typeof d === 'string' ? str(v[k]) : Array.isArray(v[k]) ? v[k].filter(r => r && typeof r === 'object').map(r => Object.fromEntries(LISTS[k].map(f => [f, str(r[f])]))) : d]))
  return out
}
export function readResume() { try { const v = JSON.parse(localStorage.getItem(STORE)); return v && typeof v === 'object' ? tidy(v) : null } catch { return null } }
export function writeResume(r) { try { if (r) localStorage.setItem(STORE, JSON.stringify(r)); else localStorage.removeItem(STORE); return true } catch { return false } }
export const isBlank = r => !Object.entries(r).some(([k, v]) => (typeof v === 'string' ? v.trim() : v.some(row => Object.entries(row).some(([f, x]) => !(k === 'skills' && f === 'label') && x.trim()))))

// First lines for the projects of this site. [Brackets] are facts only the learner knows.
export const PROJECT_TEXT = {
  'p-alu': ['Verilog', 'Designed an 8-bit ALU with [number] operations and zero, carry, overflow and negative flags\nVerified it with a self-checking testbench that compares [number] random operations with a reference model'],
  'p-traffic': ['Verilog', 'Designed a state machine for a two-road traffic light with pedestrian request and timed states\nChecked every state transition in simulation, including [corner case you found]'],
  'p-uart': ['Verilog', 'Designed a UART transmitter and a receiver with 16x oversampling at [baud rate] baud\nVerified both in loopback with [number] random bytes and forced framing errors'],
  'p-fifo': ['SystemVerilog, assertions', 'Designed a synchronous FIFO with parameterised width and depth\nBuilt a class-based testbench with random traffic and a queue scoreboard, reaching [number]% functional coverage\nWrote assertions for overflow, underflow and flag errors'],
  'p-i2c': ['Verilog', 'Implemented an I2C master with read and write transactions at 100 kHz\nTested it against a slave model, including NACK from a wrong address'],
  'p-arb': ['SystemVerilog, assertions', 'Designed a round-robin arbiter for [number] requesters\nWrote assertions that the grant is one-hot, goes only to a requester and starves nobody'],
  'p-fir': ['Verilog, Python', 'Designed a pipelined [number]-tap FIR filter in fixed point that meets [number] MHz\nMatched the RTL output with a Python model, sample by sample'],
  'p-risc': ['Verilog', 'Built a five-stage RV32I processor with forwarding, load-use stalls and branch flushing\nRan [number] assembly programs with an average CPI of [number]'],
  'p-axi': ['SystemVerilog, UVM', 'Built a UVM environment for an AXI-lite slave with agent, scoreboard and register model\nReached [number]% functional coverage, including back-to-back transfers and error responses'],
}

export const EXAMPLE = {
  name: 'Asha Rao', headline: 'RTL design engineer (entry level)', email: 'asha@example.com', phone: '+91 00000 00000', place: 'Bengaluru', links: 'github.com/your-name\nlinkedin.com/in/your-name',
  summary: 'Final-year electronics student who designs and verifies small digital blocks in Verilog. Looking for an RTL design internship from June 2027.',
  skills: [{ label: 'Languages', text: 'Verilog, SystemVerilog, Python, Tcl' }, { label: 'Tools', text: 'Icarus Verilog, GTKWave, Yosys, Vivado, Git' }, { label: 'Concepts', text: 'FSMs, FIFOs, clock domain crossing, setup and hold analysis' }],
  projects: [
    { title: 'UART transmitter and receiver', tools: 'Verilog', when: '2026', points: 'Designed a UART with 16x oversampling at 115200 baud, tested in loopback with 1,000 random bytes\nFound and fixed a start-bit error by sampling in the middle of each bit' },
    { title: 'Synchronous FIFO', tools: 'SystemVerilog, assertions', when: '2026', points: 'Designed a FIFO with parameterised width and depth\nBuilt a testbench with a queue scoreboard and reached 100% coverage of the full, empty and simultaneous read/write cases' },
  ],
  work: [], education: [{ title: 'B.Tech, Electronics and Communication', org: 'Your college', when: '2023 to 2027', note: 'CGPA 8.4' }], certs: 'Verilog HDL from Zero, DiveInSILICON', extra: 'Second place in the college digital design contest, 2026',
}

const WEAK = /^(i|we|my|the|a|an|was|were|worked|working|responsible|helped|did|made|used|using|learned|learnt|project)\b/i
/** [state, text]: state is ok, todo or tip. */
export function review(r, pages) {
  const bullets = [...r.projects, ...r.work].flatMap(p => lines(p.points)), own = r.projects.filter(p => p.title.trim())
  const weak = bullets.find(b => WEAK.test(b)), numbers = bullets.filter(b => /\d/.test(b.replace(/\[[^\]]*\]/g, ''))).length
  const all = JSON.stringify(r), open = (all.match(/\[[^\]"{}[]{2,40}\]/g) || [])
  const thin = own.find(p => lines(p.points).length < 2)
  return [
    [r.name.trim() && /\S+@\S+\.\S+/.test(r.email) && r.phone.replace(/\D/g, '').length >= 10 ? 'ok' : 'todo', 'Name, email and phone number are there'],
    [/github|gitlab|linkedin/i.test(r.links) ? 'ok' : 'todo', 'A link to your code or LinkedIn profile'],
    [own.length >= 2 ? 'ok' : 'todo', own.length >= 2 ? `${own.length} projects` : 'At least two projects. For a first job they matter most'],
    [own.length && !thin ? 'ok' : 'todo', thin ? `Two to four points for “${thin.title}”` : 'Two to four points for each project'],
    [bullets.length && !weak ? 'ok' : 'todo', weak ? `Start with a strong verb instead of “${weak.split(' ').slice(0, 3).join(' ')}…”: Designed, Verified, Reduced` : 'Every point starts with a strong verb'],
    [bullets.length && numbers * 2 >= bullets.length ? 'ok' : 'todo', 'Numbers in at least half of the points: width, MHz, coverage, tests'],
    [r.skills.filter(s => s.text.trim()).length >= 2 ? 'ok' : 'todo', 'Languages and tools are listed'],
    ...(open.length ? [['todo', `Fill in ${open.slice(0, 2).join(' and ')}${open.length > 2 ? ` and ${open.length - 2} more` : ''}`]] : []),
    [pages <= 1 ? 'ok' : 'todo', pages <= 1 ? 'Fits on one page' : 'Longer than one page. Cut the weakest points first'],
  ]
}

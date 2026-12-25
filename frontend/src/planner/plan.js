import { COURSES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { MODULES, STEPS } from '../details.data'
import { PROBLEMS } from '../practice/list'
import { itemKey } from '../ProgressContext'
import { PATHS } from './paths'

// A plan is only the learner's choices. The weeks are worked out from them each time, so they follow the site's content.
//   { path, hours: per week, start: 'YYYY-MM-DD', free: skip Pro courses, extras: with problems, questions and projects, skip: tasks done before the plan began }
const STORE = 'dis_plan'
export const HOURS = [3, 40]
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(d + 'T00:00:00').getTime())
export function readPlan() {
  try {
    const p = JSON.parse(localStorage.getItem(STORE))
    return p && PATHS.some(x => x.id === p.path) && p.hours >= HOURS[0] && p.hours <= HOURS[1] && isDay(p.start) && Array.isArray(p.skip) ? p : null
  } catch { return null }
}
export const writePlan = p => { try { if (p) localStorage.setItem(STORE, JSON.stringify(p)); else localStorage.removeItem(STORE) } catch { /* storage blocked */ } }

export const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const toDate = s => new Date(s + 'T00:00:00')
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

// What to practise once a course is finished: topics from RTL practice, a question bank, a project
const AFTER = {
  'cmos-basics': { bank: 'i-cmos' },
  'digital-for-vlsi': { bank: 'i-digital' },
  'verilog-zero': { topics: ['Combinational', 'Arithmetic', 'Sequential', 'Find the bug'], bank: 'i-rtl', project: 'p-alu' },
  'advanced-rtl': { topics: ['State machines', 'Memory and flow control', 'Clock crossing'], project: 'p-uart' },
  'sv-verification': { project: 'p-fifo' },
  uvm: { bank: 'i-dv' },
  sta: { bank: 'i-sta' },
  'pd-flow': { bank: 'i-pd' },
  'rtl-practice': { topics: ['Read the waveform'], bank: 'i-code' },
}
const PROBLEM_HOURS = { Easy: .4, Medium: .75, Hard: 1.25 }
const QUESTION_HOURS = .25

/** Every task of a path in order: { id, key, step, hours, group, title, to, pro? }. key and step are what ProgressContext saves. */
export function tasksOf({ path, free, extras }) {
  const want = PATHS.find(p => p.id === path).courses || COURSES.map(c => c.id)
  const out = []
  for (const cid of want) {
    const c = COURSES.find(x => x.id === cid), mods = MODULES[cid]
    if (!(free && c.pro)) mods.forEach((m, i) => out.push({ key: itemKey('courses', cid), step: i, hours: c.hours / mods.length, group: c.title, kind: 'Course', title: m.t, to: `/courses/${cid}`, pro: !!c.pro }))
    const a = extras && AFTER[cid]      // problems and questions are free, so they stay when a Pro course is left out
    if (!a) continue
    for (const p of PROBLEMS.filter(x => a.topics?.includes(x.topic))) out.push({ key: 'practice:rtl', step: p.n, hours: PROBLEM_HOURS[p.level], group: 'RTL practice', kind: 'Practice', title: p.title, to: `/practice/${p.id}` })
    if (a.bank) { const b = CATALOG.interview.items.find(x => x.id === a.bank); STEPS[a.bank].forEach((s, i) => out.push({ key: itemKey('interview', a.bank), step: i, hours: QUESTION_HOURS, group: b.title, kind: 'Interview', title: s.t, to: `/interview/${a.bank}` })) }
    if (a.project) { const pr = CATALOG.projects.items.find(x => x.id === a.project), total = Number(/\d+/.exec(pr.meta[0])[0]); STEPS[a.project].forEach((s, i, all) => out.push({ key: itemKey('projects', a.project), step: i, hours: total / all.length, group: pr.title, kind: 'Project', title: s.t, to: `/projects/${a.project}` })) }
  }
  return out.map(t => ({ ...t, id: `${t.key}/${t.step}` }))
}

/** Fills the weeks one after another. A task is never split; a week may end a little under or over its hours. */
export function weeksOf(plan) {
  const skip = new Set(plan.skip), tasks = tasksOf(plan).filter(t => !skip.has(t.id))
  const weeks = []
  let sum = 0
  for (const t of tasks) {
    const at = Math.floor((sum + t.hours / 2) / plan.hours)      // a task belongs to the week that holds its middle
    while (weeks.length <= at) weeks.push({ tasks: [], hours: 0 })
    weeks[at].tasks.push(t); weeks[at].hours += t.hours
    sum += t.hours
  }
  const start = toDate(plan.start)
  return weeks.map((w, i) => ({ ...w, n: i + 1, from: addDays(start, i * 7), to: addDays(start, i * 7 + 6) }))
}
export const totalHours = tasks => tasks.reduce((a, t) => a + t.hours, 0)

/** Tasks of a week, joined per course or project. */
export function groupsOf(tasks) {
  const out = []
  for (const t of tasks) { const last = out.at(-1); if (last?.group === t.group) last.tasks.push(t); else out.push({ group: t.group, kind: t.kind, to: t.to, pro: t.pro, tasks: [t] }) }
  return out
}

// ---------- calendar file ----------
const esc = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n')
// Lines may be 75 bytes at most; longer ones continue after a line break and a space
const fold = line => { let out = '', size = 0; for (const ch of line) { const n = new TextEncoder().encode(ch).length; if (size + n > 74) { out += '\r\n '; size = 1 } out += ch; size += n } return out }
export function calendar(weeks, site) {
  const day = d => ymd(d).replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DiveInSILICON//Study planner//EN',
    ...weeks.filter(w => w.tasks.length).flatMap(w => ['BEGIN:VEVENT', `UID:${day(w.from)}-week${w.n}@diveinsilicon`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(w.from)}`, `DTEND;VALUE=DATE:${day(addDays(w.from, 7))}`, 'TRANSP:TRANSPARENT',
      `SUMMARY:${esc(`VLSI study, week ${w.n}: ${[...new Set(w.tasks.map(t => t.group))].slice(0, 2).join(', ')}`)}`,
      `DESCRIPTION:${esc(groupsOf(w.tasks).map(g => `${g.group}: ${g.tasks.map(t => t.title).join('; ')}`).join('\n') + `\n${site}/planner`)}`, 'END:VEVENT']),
    'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}

// Offline answers for Sili, built only from the site's own content.
// Used when the AI service is not configured or cannot be reached, so the assistant still helps.
import { COURSES, STAGES } from '../courses.data'
import { CATALOG } from '../catalog.data'
import { MODULES, STEPS } from '../details.data'
import { PROBLEMS } from '../practice/list'
import { GLOSSARY } from '../practice/glossary.data'

const STOP = new Set(('a an the is are was were be to of in on for and or with what which who how why when where do does did can could ' +
  'should would will i me my you your it its this that these those please tell explain about between vs versus give some any ' +
  'simple words word mean means meaning define definition difference am want need know learn study ' +
  // common Hinglish filler
  'kya kyu kyun kaise kaisa kese kab kaha kahan hai h hain ho tha thi ka ki ke ko se me mein mai main mujhe muje mera meri ' +
  'batao bata samjhao samjha bhai yaar aur ya ek koi kuch karna karu karo kar sakta chahiye wala wali raha rahe').split(' '))

const stem = w => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
const words = text => (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(stem)

const itemPath = key => (key.startsWith('i-') ? '/interview/' : key.startsWith('p-') ? '/projects/' : '/internships/') + key
const allItems = Object.values(CATALOG).flatMap(c => c.items)
const titleOf = key => allItems.find(x => x.id === key)?.title || key

// One searchable entry per lesson, question, milestone and checklist step.
const DOCS = [
  ...Object.entries(MODULES).flatMap(([cid, steps]) => steps.filter(st => !st.locked).map(st => ({
    t: st.t, d: st.d, a: st.a, href: `/courses/${cid}`, from: COURSES.find(c => c.id === cid)?.title || cid,
  }))),
  ...Object.entries(STEPS).flatMap(([key, steps]) => steps.map(st => ({
    t: st.t, d: st.d, a: st.a, href: itemPath(key), from: titleOf(key),
  }))),
  ...GLOSSARY.map(([t, , d]) => ({ t, d, href: `/glossary?q=${encodeURIComponent(t)}`, from: 'the glossary' })),
].map(doc => ({ ...doc, tw: new Set(words(doc.t)), bw: new Set(words(`${doc.d} ${doc.a || ''}`)) }))

const COURSE_DOCS = COURSES.map(c => ({ c, w: new Set(words(`${c.title} ${c.skills.join(' ')} ${c.blurb}`)) }))

// Paired terms: a lesson titled "setup ..." should not answer a question about "hold".
const CONTRAST = new Set(['setup', 'hold', 'blocking', 'nonblocking', 'synchronou', 'asynchronou', 'moore', 'mealy', 'nmo', 'pmo', 'latch', 'flop', 'static', 'dynamic', 'read', 'write', 'master', 'slave'])

const has = (q, ...keys) => keys.some(k => new RegExp(`\\b${k}`, 'i').test(q))
const list = rows => rows.map(r => `- ${r}`).join('\n')
const level = q => (has(q, 'beginner', 'basic', 'easy', 'new', 'naya', 'shuru', 'start') ? 'Beginner' : has(q, 'intermediate', 'medium') ? 'Intermediate' : has(q, 'advanced', 'hard', 'expert') ? 'Advanced' : null)

function catalogAnswer(kind, q, intro) {
  const want = level(q)
  const items = CATALOG[kind].items.filter(x => !want || x.tag === want || kind !== 'projects')
  const shown = (items.length ? items : CATALOG[kind].items).slice(0, 6)
  return `${intro}\n\n${list(shown.map(x => `[${x.title}](/${kind}/${x.id}) (${x.tag}): ${x.blurb}`))}\n\nSee everything in [${kind === 'interview' ? 'Interview prep' : kind[0].toUpperCase() + kind.slice(1)}](/${kind}).`
}

function startAnswer() {
  const first = STAGES.slice(0, 3).map(s => {
    const cs = COURSES.filter(c => c.stage === s.id)
    return `**${s.label}**: ${cs.map(c => `[${c.title}](/courses/${c.id})`).join(', ')}`
  })
  return `A good order is to follow the chip design flow:\n\n${list(first)}\n\nStart with **Semiconductor Devices and CMOS Basics**, then digital logic, then Verilog. Practise each step in the [Verilog Playground](/playground) and build the [8-bit ALU project](/projects/p-alu) once you know the basics.\n\nThe full step-by-step plan is on the [study roadmap](/roadmap).`
}

function search(q) {
  const qw = [...new Set(words(q))]
  if (!qw.length) return null
  const scored = DOCS.map(doc => {
    let s = 0
    for (const w of qw) { if (doc.tw.has(w)) s += 3; else if (doc.bw.has(w)) s += 1 }
    for (const w of doc.tw) if (CONTRAST.has(w) && !qw.includes(w)) s -= 2.5
    return { doc, s: s / Math.sqrt(doc.tw.size + 2) }
  }).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
  const courses = COURSE_DOCS.map(({ c, w }) => ({ c, s: qw.filter(x => w.has(x)).length })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
  return { best: scored[0], more: scored.slice(1, 3), course: courses[0]?.c, qn: qw.length }
}

export function localAnswer(question) {
  const q = question.toLowerCase()

  if (/^\s*(hi|hii+|hello|hey|namaste|namaskar|hola|yo)\b[\s!.?]*$/.test(q)) {
    return 'Hi! I can point you to the right course, project, interview questions or internship track on DiveInSILICON. Try asking:\n\n- Where should I start with VLSI?\n- What is setup time?\n- Suggest a beginner Verilog project'
  }
  if (has(q, 'quiz', 'mcq', 'mock test', 'online test')) {
    return 'Take a [timed mock test](/quiz): ten questions in ten minutes, mixed or on one topic, with an explanation for every answer.'
  }
  if (has(q, 'k-map', 'kmap', 'karnaugh', 'k map')) {
    return 'The [K-map solver](/lab?tool=kmap) takes up to four inputs, draws the groups and gives the smallest expression with its Verilog. It can also give you a map to solve and check your answer.'
  }
  if (has(q, 'sequence detector', 'state machine builder', 'fsm builder')) {
    return 'Use the [state machine builder](/lab?tool=fsm): type a pattern such as 1011, choose Moore or Mealy, step through it bit by bit and copy the Verilog.'
  }
  if (has(q, 'resume', 'cv')) {
    return 'The [resume builder](/resume) makes a one-page resume for VLSI roles, with a checklist. It stays in your browser, and you save it as a PDF.'
  }
  if (has(q, 'cheat sheet', 'cheatsheet', 'formula sheet')) {
    return 'There are printable [cheat sheets](/cheatsheets) for Verilog, SystemVerilog, UVM, timing and SDC, CMOS and digital logic, and Linux with Vim and Tcl.'
  }
  if (has(q, 'planner', 'study plan', 'timetable', 'time table', 'schedule')) {
    return 'The [study planner](/planner) turns your goal, weekly hours and start date into a list for every week. You can add it to your calendar.'
  }
  if (has(q, 'my notes', 'take notes', 'write notes')) {
    return 'Choose “Add a note” next to any lesson, interview question or RTL problem. All of them are collected under [My notes](/notes).'
  }
  if (has(q, 'calculator', 'calculate', 'converter', 'fifo depth')) {
    return 'The [calculators](/tools) work out setup and hold slack, FIFO depth, power, UART baud rate and synchroniser MTBF, and convert numbers between decimal, hex, binary and Gray code.'
  }
  if (has(q, 'practice', 'practise', 'coding', 'hdlbits', 'problem') && !has(q, 'interview', 'project')) {
    const want = level(q), rows = PROBLEMS.filter(p => (want ? p.level === { Beginner: 'Easy', Intermediate: 'Medium', Advanced: 'Hard' }[want] : p.level === 'Easy')).slice(0, 5)
    return `[RTL practice](/practice) has ${PROBLEMS.length} problems that are checked in your browser. You could try:\n\n${list(rows.map(p => `[${p.title}](/practice/${p.id}) (${p.level})`))}`
  }
  if (has(q, 'playground', 'simulat', 'run verilog', 'compile', 'waveform')) {
    return 'You can write and run Verilog in the browser in the [Verilog Playground](/playground): write a design and a testbench, run it, and check the output and waveform.'
  }
  if (has(q, 'roadmap', 'where should i start', 'where to start', 'kaha se', 'kahan se', 'shuru', 'start learning', 'path', 'beginner') && !has(q, 'project', 'intern', 'interview')) {
    return startAnswer()
  }
  if (has(q, 'project')) return catalogAnswer('projects', q, 'Here are projects from the site that fit:')
  if (has(q, 'intern', 'job', 'career')) return catalogAnswer('internships', q, 'These internship tracks list what each role expects and a checklist to get ready:')
  const topicWords = words(q).filter(w => !['interview', 'prep', 'preparation', 'question', 'mock', 'round', 'practice', 'practise', 'crack', 'chahiye', 'help'].includes(w))
  if (has(q, 'interview', 'mock') && !topicWords.length) return catalogAnswer('interview', q, 'Interview prep has question banks with model answers, timed coding practice and mock rounds:')
  if (has(q, 'interview', 'question', 'mock')) {
    const bank = CATALOG.interview.items
      .map(x => ({ x, s: topicWords.filter(w => words(`${x.title} ${x.skills.join(' ')}`).includes(w)).length }))
      .filter(r => r.s > 0).sort((p, r) => r.s - p.s)[0]?.x
    if (bank) {
      const qs = (STEPS[bank.id] || []).slice(0, 4).map(st => st.t)
      return `The [${bank.title}](/interview/${bank.id}) ${bank.tag.toLowerCase()} is the place for this: ${bank.blurb}` +
        (qs.length ? `\n\nIt includes questions like:\n${list(qs)}\n\nOpen it to see the model answers and mark the ones you have practised.` : '')
    }
  }
  if (has(q, 'course') && has(q, 'all', 'which', 'list', 'kaun', 'available')) {
    return `There are ${COURSES.length} courses, ordered along the chip design flow:\n\n${list(COURSES.map(c => `[${c.title}](/courses/${c.id}) (${c.level})`))}`
  }
  if (has(q, 'login', 'log in', 'sign in', 'signup', 'sign up', 'account', 'password', 'progress')) {
    return 'Create a free account on the [sign up page](/signup), or log in with email, Google or Microsoft on the [log in page](/login). Once you are signed in, the steps you mark as done are saved and shown on your [dashboard](/dashboard).'
  }

  const r = search(q)
  const strong = r?.best && r.best.s >= (r.qn > 1 ? 0.9 : 0.6)
  if (strong) {
    const { doc } = r.best
    const body = doc.a ? `${doc.d.length < 90 ? '' : doc.d + '\n\n'}${doc.a}` : doc.d
    const also = r.more.filter(m => m.s >= r.best.s * 0.6 && m.doc.href !== doc.href)
    return `**${doc.t}**\n\n${body}\n\nFrom [${doc.from}](${doc.href}).` +
      (also.length ? `\n\nRelated:\n${list(also.map(m => `[${m.doc.t}](${m.doc.href})`))}` : '')
  }
  if (r?.course) {
    const c = r.course
    return `The best place for this on the site is [${c.title}](/courses/${c.id}): ${c.blurb}\n\nIt covers ${c.skills.join(', ')}.`
  }
  return 'I could not find that in the site content. Right now I can answer from DiveInSILICON\'s own lessons and questions, so try naming a topic, such as setup time, FSM, UVM or CMOS inverter.\n\nYou can also browse [Courses](/courses), [Interview prep](/interview) or [Projects](/projects).'
}

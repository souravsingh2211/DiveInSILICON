import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { COURSES } from './courses.data'
import { CATALOG } from './catalog.data'
import { problem } from './practice/list'

const SITE = 'DiveInSILICON'
const DEFAULT_DESC = 'Learn VLSI and chip design: courses from CMOS to physical design, interview prep, hands-on projects, internship tracks and a browser Verilog playground.'

const SECTIONS = {
  '/courses': ['Courses', 'VLSI courses that follow the chip design flow, from transistors to tape-out.'],
  '/roadmap': ['Study roadmap', 'A step-by-step study plan for becoming a VLSI engineer.'],
  '/interview': ['Interview prep', 'VLSI interview question banks, RTL coding practice and mock rounds with model answers.'],
  '/projects': ['Projects', 'Guided VLSI projects with milestones: ALU, UART, FIFO, RISC-V core and more.'],
  '/internships': ['Internships', 'What VLSI internship tracks expect, with checklists to get ready.'],
  '/playground': ['Verilog Playground', 'Write, simulate and view waveforms for Verilog right in the browser.'],
  '/pro': ['Pro', 'Open the advanced VLSI courses with one payment.'],
  '/flashcards': ['Flashcards', 'Revise VLSI interview questions with flashcards.'],
  '/practice': ['RTL practice', 'Verilog design problems that are simulated and checked in your browser, from multiplexers to skid buffers.'],
  '/quiz': ['Timed mock test', 'Ten VLSI questions in ten minutes, with an explanation for every answer.'],
  '/tools': ['Calculators', 'Setup and hold slack, FIFO depth, power, UART baud rate, MTBF and number conversion.'],
  '/glossary': ['Glossary', 'Short, plain explanations of VLSI and chip design words.'],
  '/lab': ['Design lab', 'Interactive K-map solver, state machine builder and CMOS gate viewer that write Verilog for you.'],
  '/planner': ['Study planner', 'A week-by-week VLSI study plan from your goal, your hours and your start date.'],
  '/resume': ['Resume builder', 'Build a one-page resume for VLSI internships and entry-level jobs in your browser.'],
  '/cheatsheets': ['Cheat sheets', 'Printable cheat sheets for Verilog, SystemVerilog, UVM, timing, CMOS and Linux.'],
  '/notes': ['My notes', null],
  '/help': ['Help centre', 'Answers about courses, progress, certificates and the Verilog Playground.'],
  '/contact': ['Contact us', 'Ask a question, report a problem or send feedback.'],
  '/privacy': ['Privacy notice', 'What DiveInSILICON stores and why.'],
  '/terms': ['Terms of use', 'The basics of using DiveInSILICON.'],
  '/login': ['Log in', null],
  '/signup': ['Sign up', null],
  '/dashboard': ['Dashboard', null],
}
// Kept here so that the titles do not pull in the sheets themselves
const SHEET_NAMES = { verilog: 'Verilog', systemverilog: 'SystemVerilog', uvm: 'UVM', timing: 'Timing and SDC', cmos: 'CMOS and digital logic', linux: 'Linux, Vim and Tcl' }
const KIND = { '/interview': 'interview', '/projects': 'projects', '/internships': 'internships' }

function lookup(pathname) {
  if (pathname === '/') return [null, DEFAULT_DESC]
  const [, first, id] = pathname.split('/')
  const base = '/' + first
  if (id) {
    const pr = base === '/practice' && problem(id)
    const sheet = base === '/cheatsheets' && SHEET_NAMES[id]
    if (sheet) return [`${sheet} cheat sheet`, `A printable ${sheet} cheat sheet for chip design students.`]
    if (pr) return [pr.title, `${pr.level} RTL problem: ${pr.title}. Write the Verilog and check it in your browser.`]
    const item = base === '/courses' ? COURSES.find(c => c.id === id) : KIND[base] && CATALOG[KIND[base]].items.find(c => c.id === id)
    if (item) return [item.title, item.blurb]
    return ['Page not found', null]
  }
  return SECTIONS[base] || ['Page not found', null]
}

// Keeps the browser tab title and meta description in step with the current route.
export default function PageTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const [title, desc] = lookup(pathname.replace(/\/+$/, '') || '/')
    document.title = title ? `${title} · ${SITE}` : `${SITE} · Learn VLSI and chip design`
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta) }
    meta.content = desc || DEFAULT_DESC
  }, [pathname])
  return null
}

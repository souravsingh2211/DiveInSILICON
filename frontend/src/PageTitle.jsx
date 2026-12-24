import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { COURSES } from './courses.data'
import { CATALOG } from './catalog.data'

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
  '/help': ['Help centre', 'Answers about courses, progress, certificates and the Verilog Playground.'],
  '/contact': ['Contact us', 'Ask a question, report a problem or send feedback.'],
  '/privacy': ['Privacy notice', 'What DiveInSILICON stores and why.'],
  '/terms': ['Terms of use', 'The basics of using DiveInSILICON.'],
  '/login': ['Log in', null],
  '/signup': ['Sign up', null],
  '/dashboard': ['Dashboard', null],
}
const KIND = { '/interview': 'interview', '/projects': 'projects', '/internships': 'internships' }

function lookup(pathname) {
  if (pathname === '/') return [null, DEFAULT_DESC]
  const [, first, id] = pathname.split('/')
  const base = '/' + first
  if (id) {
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

import { useTheme } from '../ThemeContext'
import './CourseThumbnail.css'

// Real text stays sharp at every card size and keeps the topic names accurate.
const TITLES = {
  'cmos-basics': ['CMOS', 'BASICS'],
  'digital-for-vlsi': ['DIGITAL', 'LOGIC'],
  'verilog-zero': ['VERILOG', 'HDL'],
  'advanced-rtl': ['ADVANCED', 'RTL'],
  'sv-verification': ['SV', 'VERIFICATION'],
  uvm: ['UVM', 'MASTERCLASS'],
  synthesis: ['LOGIC', 'SYNTHESIS'],
  sta: ['STATIC', 'TIMING'],
  'pd-flow': ['PHYSICAL', 'DESIGN'],
  'low-power': ['LOW POWER', 'DESIGN'],
  dft: ['DFT &', 'SCAN'],
  'analog-ic': ['ANALOG IC', 'BASICS'],
  'vlsi-interview': ['VLSI', 'INTERVIEW'],
  'rtl-practice': ['RTL CODING', 'PRACTICE'],
}
const COMPACT_TITLES = new Set(['advanced-rtl', 'low-power', 'vlsi-interview', 'rtl-practice'])

export default function CourseThumbnail({ topic, className = '', label }) {
  const { dark } = useTheme()
  const theme = dark ? 'editorial-dark' : 'editorial-light'
  const lines = label ? [label.toUpperCase()] : (TITLES[topic] || [topic.replaceAll('-', ' ').toUpperCase()])
  const long = COMPACT_TITLES.has(topic) || lines.some(line => line.length > 10)

  return (
    <div className={`cr-thumb ${className}`}>
      <img src={`/course-thumbnails/${theme}/${topic}.webp`} alt="" loading="lazy" decoding="async" />
      <span className={`cr-thumb-title${long ? ' cr-thumb-title-long' : ''}`} aria-hidden="true">
        {lines.map((line, index) => <span key={index}>{line}</span>)}
      </span>
    </div>
  )
}

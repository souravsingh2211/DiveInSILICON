import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { OPEN_PLAYGROUND, padHash } from './playground'
import './PlaygroundDock.css'

const READING = /^\/(courses|interview|projects)\/[^/]+/

/** The simulator in a side panel, so a learner can read and code on the same page. */
export default function PlaygroundDock() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [src, setSrc] = useState('')          // empty until the first use, so nothing loads before that
  const [title, setTitle] = useState('')
  const frame = useRef(null), opener = useRef(null), closeBtn = useRef(null)
  const allowed = pathname !== '/playground' && pathname !== '/login' && pathname !== '/signup'
  const show = open && allowed

  useEffect(() => {
    const go = ({ detail: pad }) => {
      opener.current = document.activeElement
      if (pad.design != null) {
        const url = '/simulator/index.html?embed=1#' + padHash(pad)
        const win = frame.current?.contentWindow
        if (win?.diveChanged?.() && !window.confirm('You have changed the code in the playground. Replace it with this example?')) { setOpen(true); return }
        if (win?.diveLoad) win.diveLoad(url.split('#')[1]); else setSrc(url)
        setTitle(pad.title || '')
      } else setSrc(s => s || '/simulator/index.html?embed=1')
      setOpen(true)
    }
    window.addEventListener(OPEN_PLAYGROUND, go)
    return () => window.removeEventListener(OPEN_PLAYGROUND, go)
  }, [])

  // the page makes room for the panel instead of hiding under it
  useEffect(() => {
    document.documentElement.classList.toggle('pg-open', show)
    if (show) closeBtn.current?.focus({ preventScroll: true })
    return () => document.documentElement.classList.remove('pg-open')
  }, [show])

  const close = () => { setOpen(false); opener.current?.focus?.({ preventScroll: true }) }

  return (
    <>
      {allowed && !open && READING.test(pathname) && (
        <button type="button" className="pg-tab" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PLAYGROUND, { detail: {} }))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></svg>Playground
        </button>
      )}
      {src && (
        <aside className="pg-dock" aria-label="Verilog playground" hidden={!show} onKeyDown={e => { if (e.key === 'Escape') close() }}>
          <header>
            <div><b>Playground</b>{title && <span title={title}>{title}</span>}</div>
            <button type="button" ref={closeBtn} onClick={close}>Close</button>
          </header>
          <iframe ref={frame} src={src} title="Verilog playground" allow="clipboard-read; clipboard-write" />
        </aside>
      )}
    </>
  )
}

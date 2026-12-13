import { useState } from 'react'
import { useTheme } from '../ThemeContext'
import './Playground.css'

export default function Playground() {
  const { dark } = useTheme()
  const [loaded, setLoaded] = useState(false)

  return (
    <main className={`playground-page${dark ? ' playground-dark' : ''}`}>
      <section className="playground-frame-wrap" aria-label="Verilog simulator">
        {!loaded && <div className="playground-loading" role="status">Loading the Verilog simulator…</div>}
        <iframe
          className="playground-frame"
          src="/simulator/index.html"
          title="DiveInSILICON Verilog simulator"
          onLoad={() => setLoaded(true)}
          allow="clipboard-read; clipboard-write"
        />
      </section>
    </main>
  )
}

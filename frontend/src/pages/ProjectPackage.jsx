import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChatMarkdown from '../components/ChatMarkdown'
import CodeBlock from '../components/CodeBlock'
import { openPlayground } from '../components/playground/playground'
import { loadPackage, packageFiles, packagePad } from '../projectPackage'
import { makeZip, saveBlob } from '../zip'
import './ProjectPackage.css'

const lang = f => /\.(sv|svh)$/.test(f) ? 'systemverilog' : /\.(v|vh)$/.test(f) ? 'verilog' : f.split('.').pop()

/** Everything needed to build one project: code, parts list, wiring, steps and a ZIP of it all. */
export default function ProjectPackage({ id, title }) {
  const nav = useNavigate()
  const [got, setGot] = useState({})
  const [file, setFile] = useState('')
  useEffect(() => {
    let live = true
    loadPackage(id).then(p => { if (live) { setGot({ id, p }); setFile(p.rtl[0]) } }).catch(() => { if (live) setGot({ id, failed: true }) })
    return () => { live = false }
  }, [id])
  const p = got.id === id ? got.p : null
  if (!p) return <p className="dt-note pp-wait" role="status">{got.failed ? 'The project files could not be loaded. Reload the page to try again.' : 'Loading the project files…'}</p>

  const names = Object.keys(p.sources), shown = p.sources[file] != null ? file : names[0]
  const zip = p.id.replace(/^p-/, '') + '.zip'
  const run = () => openPlayground(packagePad(p, title))
  const parts = p.hardware.filter(h => h.need === 'Required').length

  return (
    <div className="pp">
      <section className="pp-get dt-glass">
        <div>
          <h2>Complete project package</h2>
          <p>{names.length} source files, testbench, pin file, parts list, wiring and build scripts.</p>
        </div>
        <div className="dt-acts">
          <button type="button" className="cr-go" onClick={() => saveBlob(makeZip(packageFiles(p, title)), zip)}>Download {zip}</button>
          <button type="button" className="pp-run" onClick={run}>Simulate here</button>
        </div>
      </section>

      <section>
        <h2 className="dt-h2">How it works</h2>
        <div className="pp-text"><ChatMarkdown text={p.overview} onNavigate={nav} /></div>
        <dl className="pp-spec">{p.spec.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>

      <section>
        <h2 className="dt-h2">Code</h2>
        <div className="pp-code">
          <ul>
            {names.map(f => <li key={f}><button type="button" aria-pressed={f === shown} onClick={() => setFile(f)}><b>{f}</b><span>{p.files[f]}</span></button></li>)}
          </ul>
          <CodeBlock key={shown} name={shown} lang={lang(shown)} code={p.sources[shown].trimEnd()} run={[...p.rtl, ...p.tbFiles].includes(shown) ? run : null} />
        </div>
        <p className="dt-note">The simulation should end with <code className="pp-ok">{p.expected}</code></p>
      </section>

      <section>
        <h2 className="dt-h2">Hardware you need</h2>
        <div className="pp-scroll dt-glass" tabIndex={0} role="region" aria-label="Hardware list">
          <table>
            <thead><tr><th scope="col">Item</th><th scope="col">Specification</th><th scope="col">Qty</th><th scope="col">Used for</th><th scope="col">Needed</th></tr></thead>
            <tbody>{p.hardware.map(h => <tr key={h.item + h.use}><th scope="row">{h.item}</th><td>{h.spec}</td><td>{h.qty}</td><td>{h.use}</td><td>{h.need}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="dt-note">{parts ? 'Only the simulation? Then a computer is enough.' : 'Every part here is optional: the simulation needs only a computer.'}</p>
      </section>

      {p.wiring.length > 0 && (
        <section>
          <h2 className="dt-h2">Wiring</h2>
          <div className="pp-scroll dt-glass" tabIndex={0} role="region" aria-label="Wiring">
            <table><thead><tr><th scope="col">From</th><th scope="col">To</th></tr></thead><tbody>{p.wiring.map(([a, b]) => <tr key={a + b}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table>
          </div>
        </section>
      )}

      <section className="pp-two">
        <div><h2 className="dt-h2">Run it on the board</h2><ol className="pp-text">{p.board.map(s => <li key={s}><ChatMarkdown text={s} onNavigate={nav} /></li>)}</ol></div>
        <div>
          <h2 className="dt-h2">Software</h2>
          <ul className="pp-text">{p.software.map(s => <li key={s.name}><b>{s.name}.</b> {s.use}</li>)}</ul>
          <h2 className="dt-h2">Take it further</h2>
          <ul className="pp-text">{p.extend.map(s => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>
      <p className="dt-note">{p.limits}</p>
    </div>
  )
}

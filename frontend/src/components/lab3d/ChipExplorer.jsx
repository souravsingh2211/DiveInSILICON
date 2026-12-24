import { useEffect, useRef, useState } from 'react'
import { CHIP_BLOCKS } from './chipBlocks'
import { LAYERS } from './layers'
import { useScene } from './useScene'
import './lab3d.css'

const VIEWS = ['Whole chip', 'Closer', 'Transistors']

/** 3D chip whose blocks can be picked. link(path) returns props for an <a>. */
export default function ChipExplorer({ link }) {
  const [id, setId] = useState('cpu')
  const [view, setView] = useState(0)
  const [layer, setLayer] = useState(LAYERS.length - 1)
  const label = useRef(null)
  const block = CHIP_BLOCKS.find(b => b.id === id)
  const { box, scene, status } = useScene(async (el, live) => {
    const { createChip } = await import('./chipScene')
    return live() ? createChip(el, { selected: id, onSelect: setId, label: label.current }) : null
  })
  useEffect(() => { scene.current?.select(id) }, [id, scene, status])
  useEffect(() => { scene.current?.level(view) }, [view, scene, status])
  useEffect(() => { scene.current?.layers(layer) }, [layer, scene, status])

  return (
    <div className="lx lx-chip">
      <div className="lx-view" ref={box}>
        <div className="lx-tag" ref={label} aria-hidden="true"><span>{block.name}</span></div>
        {status === 'ready' && (
          <div className="lx-tools">
            {view === 2 && (
              <div className="lx-peel">
                <label htmlFor="lx-layer">Remove layers<output>{LAYERS[layer]}</output></label>
                <input id="lx-layer" type="range" min="0" max={LAYERS.length - 1} value={layer} aria-valuetext={LAYERS[layer]} onChange={e => setLayer(+e.target.value)} />
                <p>A tiny piece of this block, enlarged. Gates are green, copper wires sit above them. Simplified and not to scale.</p>
              </div>
            )}
            <div className="lx-zoom" role="group" aria-label="How close to look">
              {VIEWS.map((v, i) => <button key={v} type="button" aria-pressed={view === i} onClick={() => setView(i)}>{v}</button>)}
            </div>
          </div>
        )}
        {status !== 'ready' && <p className="lx-note" role="status">{status === 'failed' ? 'The 3D view could not start in this browser. You can still explore every block with the buttons.' : 'Loading the 3D chip…'}</p>}
      </div>
      <div className="lx-side">
        <div className="lx-info" aria-live="polite" style={{ '--c': block.color }} key={id}>
          <h3>{block.name}</h3>
          <p>{block.text}</p>
          <dl><dt>Who builds it</dt><dd>{block.job}</dd></dl>
          <a className="lx-go" {...link(block.to)}>{block.course} &rarr;</a>
        </div>
        <div className="lx-picks" role="group" aria-label="Blocks of the chip">
          {CHIP_BLOCKS.map(b => <button key={b.id} type="button" aria-pressed={b.id === id} style={{ '--c': b.color }} onClick={() => setId(b.id)}>{b.name}</button>)}
        </div>
      </div>
    </div>
  )
}

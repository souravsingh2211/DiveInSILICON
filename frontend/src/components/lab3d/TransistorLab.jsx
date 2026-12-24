import { useEffect, useState } from 'react'
import { drainCurrent, IMAX, region, VMAX, VTH } from './mosfet'
import { useScene } from './useScene'
import './lab3d.css'

const W = 300, H = 130
const X = v => 30 + v / VMAX * (W - 40), Y = i => H - 20 - i / IMAX * (H - 32)
const curve = vgs => Array.from({ length: 37 }, (_, k) => { const v = k * VMAX / 36; return `${k ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(drainCurrent(vgs, v)).toFixed(1)}` }).join('')
const GHOSTS = [0.9, 1.2, 1.5, 1.8].map(curve)

const SAY = {
  'Cut-off': `The gate is below the ${VTH} V threshold. No channel forms, so the switch is off.`,
  Linear: 'The gate pulls electrons into a thin channel. The transistor now behaves like a resistor that the gate controls.',
  Saturation: 'The channel pinches off near the drain. Raising the drain voltage hardly changes the current now.',
}

export default function TransistorLab({ link }) {
  const [vgs, setVgs] = useState(1.2)
  const [vds, setVds] = useState(0.4)
  const { box, scene, status } = useScene(async (el, live) => {
    const { createMosfet } = await import('./mosfetScene')
    return live() ? createMosfet(el, { vgs, vds }) : null
  })
  useEffect(() => { scene.current?.set(vgs, vds) }, [vgs, vds, scene, status])
  const id = drainCurrent(vgs, vds), mode = region(vgs, vds)

  return (
    <div className="lx lx-fet">
      <div className="lx-side">
        <div className="lx-state"><b>{mode}</b><output>{Math.round(id)} µA</output></div>
        <p className="lx-say" aria-live="polite">{SAY[mode]}</p>
        <label htmlFor="lx-vgs">Gate voltage <output>{vgs.toFixed(2)} V</output></label>
        <input id="lx-vgs" type="range" min="0" max={VMAX} step="0.05" value={vgs} onChange={e => setVgs(+e.target.value)} />
        <label htmlFor="lx-vds">Drain voltage <output>{vds.toFixed(2)} V</output></label>
        <input id="lx-vds" type="range" min="0" max={VMAX} step="0.05" value={vds} onChange={e => setVds(+e.target.value)} />
        <svg className="lx-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Drain current against drain voltage. Now ${Math.round(id)} microamps.`}>
          <path className="ax" d={`M30 8V${H - 20}H${W - 6}`} />
          {GHOSTS.map(d => <path key={d} className="gh" d={d} />)}
          <path className="cv" d={curve(vgs)} />
          <circle cx={X(vds)} cy={Y(id)} r="5" />
          <text x={W - 8} y={H - 5} textAnchor="end">Drain voltage</text><text x="34" y="14">Current</text>
        </svg>
        <a className="lx-go" {...link('/courses/cmos-basics')}>Learn how a MOSFET works &rarr;</a>
      </div>
      <div className="lx-view" ref={box}>
        <div className="lx-key" aria-hidden="true"><span style={{ '--c': '#d2574f' }}>Gate</span><span style={{ '--c': '#3f7dff' }}>Source (left), drain (right)</span><span style={{ '--c': '#16c7e8' }}>Channel and electrons</span></div>
        {status !== 'ready' && <p className="lx-note" role="status">{status === 'failed' ? 'The 3D view could not start in this browser. The sliders and the graph still work.' : 'Loading the 3D transistor…'}</p>}
      </div>
    </div>
  )
}

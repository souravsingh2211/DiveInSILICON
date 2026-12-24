import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, EdgesGeometry, InstancedMesh, LineBasicMaterial, LineSegments,
  Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry,
} from 'three'
import { clamp, makeStage } from './stage'
import { drainCurrent, IMAX, VMAX, VTH } from './mosfet'

const DEPTH = 4, L = 1.8          // device depth, half the channel length
const N = 170                     // electrons

/** NMOS cross-section. set(vgs, vds) moves the channel and the electrons. */
export function createMosfet(el, start) {
  const st = makeStage(el, { dist: 17.5, yaw: 0.42, pitch: 0.36, minPitch: 0.1, maxPitch: 1.1, lookY: -0.7, fit: 1.35 })
  const { scene } = st
  const key = new DirectionalLight('#ffffff', 2); key.position.set(4, 9, 7); scene.add(key)

  const box = (w, h, d, x, y, z, mat, edge) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m)
    if (edge) { const e = new LineSegments(new EdgesGeometry(m.geometry), new LineBasicMaterial({ color: edge, transparent: true, opacity: 0.5 })); e.position.copy(m.position); scene.add(e) }
    return m
  }
  const glass = (color, opacity) => new MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.25, metalness: 0, depthWrite: false })
  box(10, 2.4, DEPTH, 0, -1.2, 0, glass('#8fa4e8', 0.34), '#6f86d8')                      // p-type body
  box(2.6, 0.95, DEPTH - 0.02, -3.1, -0.475, 0, glass('#3f7dff', 0.5), '#2f5bff')         // source
  box(2.6, 0.95, DEPTH - 0.02, 3.1, -0.475, 0, glass('#3f7dff', 0.5), '#2f5bff')          // drain
  box(3.9, 0.16, DEPTH, 0, 0.08, 0, new MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.1, transparent: true, opacity: 0.85 }), '#8ec9f0')  // oxide
  const gate = box(3.7, 0.62, DEPTH, 0, 0.47, 0, new MeshStandardMaterial({ color: '#d2574f', roughness: 0.4, metalness: 0.3, emissive: '#ff5a3c', emissiveIntensity: 0 }))
  const metal = () => new MeshStandardMaterial({ color: '#d5dbe8', roughness: 0.45, metalness: 0.45, emissive: '#ffb340', emissiveIntensity: 0 })
  box(1.2, 0.95, DEPTH - 0.6, -3.5, 0.475, 0, metal())
  const drain = box(1.2, 0.95, DEPTH - 0.6, 3.5, 0.475, 0, metal())

  // inversion channel: a wedge that thins toward the drain and pinches off in saturation
  const z = DEPTH / 2 - 0.02
  const pos = new Float32Array([-L, -0.01, z, L, -0.01, z, L, -0.02, z, -L, -0.02, z, -L, -0.01, -z, L, -0.01, -z, L, -0.02, -z, -L, -0.02, -z])
  const wedge = new BufferGeometry()
  wedge.setAttribute('position', new BufferAttribute(pos, 3))
  wedge.setIndex([0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4])
  const channel = new Mesh(wedge, new MeshBasicMaterial({ color: '#16c7e8', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }))
  channel.frustumCulled = false; channel.renderOrder = 2; scene.add(channel)

  const electrons = new InstancedMesh(new SphereGeometry(0.075, 12, 9), new MeshBasicMaterial({ toneMapped: false, transparent: true }), N)
  electrons.renderOrder = 3   // over the see-through silicon
  const INK = { light: new Color('#0b36d8'), dark: new Color('#a9ecff') }
  electrons.frustumCulled = false; scene.add(electrons)
  let seed = 5
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const es = Array.from({ length: N }, (_, i) => ({ u: rnd(), side: i % 2 ? 1 : -1, y: rnd(), z: DEPTH / 2 - 0.05 - rnd() ** 2.6 * (DEPTH - 0.4), a: rnd() * 6.28, order: i / N }))
  const m4 = new Matrix4()

  let vgs = start.vgs, vds = start.vds, sg = vgs, sd = vds
  st.onFrame((dt, t) => {
    const k = st.reduce ? 1 : 1 - Math.exp(-dt * 9)
    sg += (vgs - sg) * k; sd += (vds - sd) * k
    const vov = Math.max(0, sg - VTH), end = Math.max(0, vov - sd), id = drainCurrent(sg, sd) / IMAX
    const a = vov * 0.42, b = Math.max(end * 0.42, vov > 0 ? 0.015 : 0)
    pos[7] = pos[19] = -0.02 - b; pos[10] = pos[22] = -0.02 - a
    wedge.attributes.position.needsUpdate = true
    channel.material.opacity = clamp(vov * 1.4, 0, 0.72)
    gate.material.emissiveIntensity = sg / VMAX * 0.7
    drain.material.emissiveIntensity = sd / VMAX * 0.45

    const moving = clamp(vov / 0.9, 0, 1) * 0.75 * clamp(id * 40, 0, 1)
    es.forEach((e, i) => {
      let x, y
      const jx = Math.sin(t * 1.7 + e.a) * 0.06, jy = Math.cos(t * 2.1 + e.a * 2) * 0.05
      if (e.order < moving) {
        // from source (left) to drain (right), squeezed into the channel under the gate
        e.u = (e.u + dt * (0.05 + 0.5 * Math.sqrt(id))) % 1
        x = -4 + e.u * 8
        const w = clamp((x + L) / (2 * L), 0, 1), inside = Math.abs(x) < L
        const deep = 0.12 + e.y * 0.6, thin = 0.05 + e.y * Math.max(0.03, a + (b - a) * w)
        const near = inside ? 1 : clamp(1 - (Math.abs(x) - L) / 0.9, 0, 1)
        y = -(deep + (thin - deep) * near)
      } else { x = e.side * (3.1 + Math.sin(e.a * 9) * 1.05) + jx; y = -0.14 - e.y * 0.62 + jy }
      electrons.setMatrixAt(i, m4.makeTranslation(x, y, e.z))
    })
    electrons.material.color.copy(document.documentElement.dataset.theme === 'dark' ? INK.dark : INK.light)
    electrons.instanceMatrix.needsUpdate = true
  })
  st.wake()
  return { set(g, d) { vgs = g; vds = d; st.wake() }, dispose: st.dispose }
}

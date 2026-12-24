import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { random } from './dieTexture'
import { LAYERS } from './layers'

// Each kind of block is wired in its own way.
const STYLE = {
  logic: { m1: 0.62, m2: 0.7, m3: 0.75 }, chain: { m1: 0.5, m2: 0.6, m3: 0.5 }, bus: { m1: 0.35, m2: 0.45, m3: 1 },
  array: { regular: true, m1: 0.8, m2: 1, m3: 0.7 }, sram: { regular: true, m1: 0.9, m2: 1, m3: 1 },
  analog: { wide: true }, bars: { wide: true }, pads: { wide: true }, coil: { coil: true, m1: 0.25, m2: 0.3 },
}
const H = 7   // half size of the piece of silicon

/** A tiny piece of one block, cut out and enlarged: fins, gates, contacts and copper wires. */
export function createMicro({ art, id }, calm) {
  const kind = STYLE[art], rnd = random(id.length * 977 + id.charCodeAt(0) * 31), group = new Group()
  const boxes = LAYERS.map(() => []), tracks = []
  const put = (layer, x0, x1, y0, y1, z0, z1) => {
    x0 = Math.max(x0, -H); x1 = Math.min(x1, H); z0 = Math.max(z0, -H); z1 = Math.min(z1, H)
    if (x1 - x0 > 0.02 && z1 - z0 > 0.02) boxes[layer].push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0])
  }
  // broken wires on one track: long runs with small gaps, or an exact repeat for memories
  const runs = density => {
    if (kind.regular) return Array.from({ length: 4 }, (_, i) => [-H + i * 3.5 + 0.25, -H + i * 3.5 + 3.5 * density])
    const out = []
    for (let p = -H - rnd() * 3; p < H;) { const l = 1.4 + rnd() * 5; if (rnd() < density) out.push([p, p + l]); p += l + 0.45 }
    return out
  }

  // transistors: silicon fins along x, gates across them, contacts between the gates
  const fins = [], gates = [], contacts = []
  for (let row = 0; row < 4; row++) {
    const z = -H + row * 3.5
    for (const dz of [0.5, 0.95, 2.1, 2.55]) fins.push([0, 0.2, z + dz + 0.1, H * 2, 0.4, 0.17])
    for (let i = 0; i < 14; i++) {
      const x = -H + 0.5 + i
      if (kind.regular || rnd() > 0.08) gates.push([x, 0.36, z + 1.63, 0.26, 0.72, 3])
      if (x + 0.5 < H) for (const dz of [0.83, 2.43]) if (kind.regular || rnd() > 0.25) contacts.push([x + 0.5, 0.68, z + dz, 0.24, 0.6, 0.62])
    }
  }

  const m1 = [], m2 = [], m3 = []
  if (kind.wide) {                                   // large hand-drawn devices: broad fingers and straps
    for (let i = 0; i < 9; i++) { const z = -H + 0.45 + i * 1.6; put(1, i % 2 ? -H : -H + 1.4, i % 2 ? H - 1.4 : H, 0.98, 1.4, z, z + 1); m1.push([-H, H, z + 0.5]) }
    for (let i = 0; i < 4; i++) { const x = -H + 0.6 + i * 3.5; put(2, x, x + 2.2, 1.95, 2.5, -H, H); m2.push([-H, H, x + 1.1]) }
    for (let i = 0; i < 2; i++) { const z = -H + 1.4 + i * 6.4; put(3, -H, H, 3.1, 3.8, z, z + 4.6); m3.push([-H, H, z + 2.3]) }
  } else {
    for (let i = 0; i < 24; i++) { const z = -H + 0.2 + i * 0.58; for (const [a, b] of runs(kind.m1)) { put(1, a, b, 0.98, 1.3, z, z + 0.3); m1.push([a, b, z + 0.15]) } }
    for (let i = 0; i < 16; i++) { const x = -H + 0.3 + i * 0.88; for (const [a, b] of runs(kind.m2)) { put(2, x, x + 0.4, 1.85, 2.25, a, b); m2.push([a, b, x + 0.2]) } }
    if (!kind.coil) for (let i = 0; i < 10; i++) { const z = -H + 0.4 + i * 1.4; for (const [a, b] of runs(kind.m3)) { put(3, a, b, 2.9, 3.5, z, z + 0.66); m3.push([a, b, z + 0.33]) } }
  }
  // vias join two layers where their wires cross
  const vias = (layer, along, across, y0, y1, w, chance) => {
    for (const [a, b, z] of along) for (const [c, d, x] of across) if (x > a + w && x < b - w && z > c + w && z < d - w && rnd() < chance) put(layer, x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2)
  }
  vias(2, m1, m2, 1.3, 1.85, kind.wide ? 0.5 : 0.24, kind.wide ? 1 : 0.22)
  vias(3, m3, m2, kind.wide ? 2.5 : 2.25, kind.wide ? 3.1 : 2.9, kind.wide ? 0.8 : 0.34, kind.wide ? 1 : 0.35)
  if (!kind.coil) for (let i = 0; i < 3; i++) {      // thick straps that carry power
    const x = -H + 1.3 + i * 4.7; put(4, x, x + 2, 4.6, 5.6, -H, H)
    for (const [a, b, z] of m3) if (x + 1 > a + 0.5 && x + 1 < b - 0.5 && rnd() < 0.4) put(4, x + 0.75, x + 1.25, kind.wide ? 3.8 : 3.5, 4.6, z - 0.25, z + 0.25)
  }

  const cube = new BoxGeometry(1, 1, 1), m4 = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3()
  const mat = (color, roughness, metalness) => new MeshStandardMaterial({ color, roughness, metalness })
  const mesh = (list, material, parent) => {
    const m = new InstancedMesh(cube, material, list.length)
    list.forEach(([x, y, z, w, h, d, turn = 0], i) => m.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromAxisAngle(up, turn), s.set(w, h, d))))
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m)
    return m
  }
  if (kind.coil) {                                   // inductor: one thick octagonal spiral
    const at = i => { const r = 6.3 - i * 0.165, a = (i + 0.5) * Math.PI / 4; return [Math.cos(a) * r, Math.sin(a) * r] }
    for (let i = 0; i < 26; i++) { const [ax, az] = at(i), [bx, bz] = at(i + 1); boxes[4].push([(ax + bx) / 2, 4.4, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.33, 1.1, 0.8, -Math.atan2(bz - az, bx - ax)]) }
  }

  const base = new Mesh(new BoxGeometry(H * 2, 2.2, H * 2), mat('#39435c', 0.35, 0.55))
  base.position.y = -1.1; base.receiveShadow = true; group.add(base)
  mesh(fins, mat('#6d86b8', 0.35, 0.5), group)
  mesh(gates, mat('#5fae8b', 0.35, 0.6), group)
  mesh(contacts, mat('#b9bec9', 0.3, 0.9), group)
  const copper = ['', '#c8734a', '#d58a55', '#dfa062', '#e9bc78']
  const layers = boxes.map((list, i) => {
    const g = new Group(); group.add(g)
    if (i && list.length) mesh(list, mat(copper[i], 0.27, 1), g)
    return { g, off: 0 }
  })

  // bright pulses: signals that run along the wires
  for (const [a, b, z] of m1) if (b - a > 2.5 && rnd() < 0.3) tracks.push([1, a, b, z, 1.16])
  for (const [a, b, x] of m2) if (b - a > 2.5 && rnd() < 0.5) tracks.push([2, a, b, x, 2.08])
  for (const [a, b, z] of m3) if (b - a > 2.5 && rnd() < 0.6) tracks.push([3, a, b, z, 3.24])
  const pulses = calm || !tracks.length ? null : new InstancedMesh(cube, new MeshBasicMaterial({ color: '#fff0c4' }), tracks.length)
  if (pulses) { pulses.frustumCulled = false; group.add(pulses) }

  let shown = LAYERS.length - 1
  return {
    group,
    layers(n) { shown = n },
    frame(dt, t) {
      let moving = false
      const k = calm ? 1 : 1 - Math.exp(-dt * 7)
      layers.forEach((l, i) => {
        const goal = i > shown ? 1 : 0
        if (Math.abs(goal - l.off) > 0.004) { l.off += (goal - l.off) * k; moving = true } else l.off = goal
        l.g.position.y = l.off * 7; l.g.visible = l.off < 0.93; l.g.scale.setScalar(1 - l.off * 0.15)
      })
      if (pulses) {
        tracks.forEach(([layer, a, b, c, y], i) => {
          const lo = Math.max(a, -H) + 0.4, hi = Math.min(b, H) - 0.4, u = (t * (0.35 + (i % 5) * 0.09) + i * 0.37) % 1, v = lo + (hi - lo) * u
          const size = layer > shown || layers[layer].off > 0.02 || hi <= lo ? 0 : 1, w = [0, 0.32, 0.42, 0.68][layer]
          p.set(layer === 2 ? c : v, y, layer === 2 ? v : c)
          s.set(size * (layer === 2 ? w : 0.6), size * 0.34, size * (layer === 2 ? 0.6 : w))
          pulses.setMatrixAt(i, m4.compose(p, q.identity(), s))
        })
        pulses.instanceMatrix.needsUpdate = true
      }
      return moving
    },
    dispose() { group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose() }) },
  }
}

import { CanvasTexture, SRGBColorSpace } from 'three'
import { CHIP_BLOCKS } from './chipBlocks'

// Muted colours that the metal layers of a real die show under a lamp.
const FILM = { cpu: '#566a8e', ai: '#77628f', cache: '#3c8088', bus: '#536c88', analog: '#a67c52', pll: '#ae9150', power: '#9c5f64', test: '#64855e', io: '#7f8698' }
// diffraction strength, roughness, metalness (0 to 255) of each kind of layout
const SURFACE = { logic: [90, 92, 215], array: [215, 66, 235], sram: [245, 58, 240], bus: [150, 70, 235], analog: [40, 88, 225], coil: [30, 70, 240], bars: [70, 74, 235], chain: [100, 92, 215], pads: [80, 76, 235] }
export const PADS = 34, PAD_STEP = 0.255, PAD_R = 4.72

export function random(seed = 11) { return () => (seed = seed * 16807 % 2147483647) / 2147483647 }
const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c }

// Rows of tiny standard cells, used as a repeating pattern over every logic area.
function cellTile(rnd) {
  const c = canvas(512), g = c.getContext('2d')
  for (let y = 0; y < 512; y += 4) {
    for (let x = 0; x < 512;) { const w = 2 + rnd() * 7, v = rnd(); g.fillStyle = v > 0.5 ? `rgba(255,248,230,${(v - 0.5) * 0.75})` : `rgba(4,6,14,${(0.5 - v) * 1.1})`; g.fillRect(x, y, w, 3); x += w + 1 }
    g.fillStyle = 'rgba(5,7,14,.38)'; g.fillRect(0, y + 3, 512, 1)
  }
  return c
}

/** Draws the whole 10 x 10 die once. Returns the colour map and a map with diffraction, roughness and metalness. */
export function dieTextures(size, anisotropy) {
  const rnd = random(), c = canvas(2048), g = c.getContext('2d'), U = 204.8
  const cells = g.createPattern(cellTile(rnd), 'repeat')
  const fill = (x, y, w, h, color, a = 1) => { g.globalAlpha = a; g.fillStyle = color; g.fillRect(x, y, w, h); g.globalAlpha = 1 }
  const clip = (x, y, w, h, fn) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(); g.restore() }

  // placed and routed logic: cells plus soft patches where the tool packed them tighter
  const logic = (x, y, w, h, color, patches = 14) => clip(x, y, w, h, () => {
    fill(x, y, w, h, color)
    for (let i = 0; i < patches; i++) {
      const px = x + rnd() * w, py = y + rnd() * h, r = (0.12 + rnd() * 0.26) * Math.max(w, h), q = g.createRadialGradient(px, py, 0, px, py, r)
      const tint = ['255,214,150', '10,14,30', '150,200,220', '190,140,190', '10,14,30'][i % 5]
      q.addColorStop(0, `rgba(${tint},.3)`); q.addColorStop(1, `rgba(${tint},0)`); fill(x, y, w, h, q)
    }
    g.fillStyle = cells; g.fillRect(x, y, w, h)
  })
  // memory macro: smooth bit cells on both sides of a decoder spine, sense amplifiers at the end
  const sram = (x, y, w, h, color, cols = 2) => {
    fill(x - 2, y - 2, w + 4, h + 4, '#12141c')
    const cw = w / cols
    for (let i = 0; i < cols; i++) {
      const x0 = x + i * cw + 1, q = g.createLinearGradient(x0, y, x0 + cw, y + h)
      q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(0.55, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,10,.25)')
      fill(x0, y, cw - 3, h, color); fill(x0, y, cw - 3, h, q)
      for (let yy = y + 2; yy < y + h; yy += 3) fill(x0, yy, cw - 3, 1, '#070a14', 0.26)
      for (let xx = x0 + 8; xx < x0 + cw - 4; xx += 9) fill(xx, y, 1, h, '#fff4dc', 0.16)
      fill(x0, y + h - Math.min(9, h * 0.12), cw - 3, 3, '#e4cfa0', 0.55)
    }
  }

  // die background: seal ring, routing and dummy fill between the blocks
  logic(0, 0, 2048, 2048, '#3a3842', 40)
  for (let i = 0; i < 900; i++) { const v = rnd() > 0.5, a = rnd() * 2048, b = rnd() * 2048, l = 40 + rnd() * 260; fill(a, b, v ? 2 : l, v ? l : 2, '#c9a878', 0.12 + rnd() * 0.16) }

  for (const b of CHIP_BLOCKS) {
    const [rx, rz, rw, rd] = b.rect, x = (rx + 5.05) * U, y = (rz + 5.05) * U, w = (rw - 0.1) * U, h = (rd - 0.1) * U, col = FILM[b.id]
    fill(x - 5, y - 5, w + 10, h + 10, '#0c0e16', 0.75)
    if (b.art === 'logic') {
      for (let k = 0; k < 4; k++) {
        const cw = w / 2 - 6, ch = h / 2 - 6, mx = k % 2, my = k > 1
        g.save(); g.translate(x + (mx ? w : 0), y + (my ? h : 0)); g.scale(mx ? -1 : 1, my ? -1 : 1) // cores are mirrored copies
        logic(0, 0, cw, ch, col, 22)
        sram(12, 12, cw * 0.34, ch * 0.3, '#4b8890', 3); sram(12, ch * 0.36, cw * 0.34, ch * 0.16, '#8c7a58', 2)
        sram(cw * 0.42, 12, cw * 0.2, ch * 0.13, '#7a6794', 2); sram(cw * 0.66, 12, cw * 0.3, ch * 0.13, '#4b8890', 4)
        logic(cw * 0.42, ch * 0.2, cw * 0.25, ch * 0.34, '#84704f', 5); logic(cw * 0.7, ch * 0.2, cw * 0.26, ch * 0.25, '#6c5a80', 5)
        sram(12, ch * 0.78, cw * 0.2, ch * 0.18, '#7a6794', 2); sram(cw * 0.27, ch * 0.86, cw * 0.28, ch * 0.1, '#8c7a58', 4)
        for (let i = 0; i < 6; i++) sram(cw * 0.62 + i * cw * 0.058, ch * 0.62, cw * 0.044, ch * 0.32, '#5a83a0', 1)
        g.restore()
      }
    } else if (b.art === 'array') {
      const n = 16, sx = w / n, m = Math.round(h / sx), sy = h / m
      logic(x, y, w, h, col, 10)
      for (let r = 0; r < m; r++) for (let q = 0; q < n; q++) {
        const X = x + q * sx, Y = y + r * sy
        fill(X + 1, Y + 1, sx - 3, sy - 3, '#0c0e18', 0.4); fill(X + 4, Y + 4, sx * 0.38, sy - 10, '#a98fbd', 0.75); fill(X + sx * 0.52, Y + 4, sx * 0.36, sy * 0.36, '#b89a76', 0.7); fill(X + sx * 0.52, Y + sy * 0.52, sx * 0.36, sy * 0.3, '#6d86a4', 0.75)
      }
      for (let q = 4; q < n; q += 4) fill(x + q * sx - 3, y, 5, h, '#14141f', 0.9)
    } else if (b.art === 'sram') {
      logic(x, y, w, h, col, 4)
      for (let r = 0; r < 2; r++) for (let q = 0; q < 8; q++) sram(x + 6 + q * (w - 6) / 8, y + 6 + r * (h / 2 + 8), (w - 6) / 8 - 8, h / 2 - 20, q % 4 === 3 ? '#4c8f86' : col, 2)
    } else if (b.art === 'bus') {
      logic(x, y, w, h, col, 8)
      for (let yy = y + 6; yy < y + h; yy += 6) fill(x, yy, w, 3, '#c6d3de', 0.34)
      for (let i = 0; i < 9; i++) sram(x + 14 + i * w / 9, y + h * 0.2, w / 9 - 38, h * 0.6, '#5b86a6', 1)
    } else if (b.art === 'analog') {
      fill(x, y, w, h, '#54453c')
      for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) { const X = x + 8 + q * w * 0.1, Y = y + 10 + r * h / 3; fill(X, Y, w * 0.085, h / 3 - 18, '#1d1a20'); for (let f = 0; f < 5; f++) fill(X + 3 + f * w * 0.016, Y + 4, 3, h / 3 - 26, '#dcae74') }
      for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) fill(x + w * 0.56 + q * w * 0.07, y + 12 + r * h * 0.08, w * 0.058, h * 0.066, (r + q) % 2 ? '#c08d59' : '#9a7a5e')
      for (let i = 0; i < 12; i++) fill(x + w * 0.56 + (i % 2) * 8, y + h * 0.56 + i * h * 0.034, w * 0.38, 4, '#e0c290')
    } else if (b.art === 'coil') {
      logic(x, y, w, h, '#5f543c', 5); fill(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84, '#2b2830', 0.8)
      g.strokeStyle = '#e2bf72'; g.lineWidth = 11; g.lineJoin = 'miter'; g.beginPath() // octagonal inductor
      for (let i = 0; i <= 8 * 4; i++) { const r = w * (0.39 - i * 0.0085), a = (i + 0.5) * Math.PI / 4; g.lineTo(x + w / 2 + Math.cos(a) * r, y + h / 2 + Math.sin(a) * r * h / w) }
      g.stroke()
    } else if (b.art === 'bars') {
      logic(x, y, w, h, col, 5)
      for (let i = 0; i < 12; i++) { fill(x + 10 + i * (w - 14) / 12, y + 10, (w - 14) / 12 - 9, h * 0.56, '#d29c8c'); fill(x + 14 + i * (w - 14) / 12, y + 14, 3, h * 0.54, '#5b343a') }
      fill(x + 8, y + h * 0.3, w - 16, 12, '#ecd2ae'); sram(x + 12, y + h * 0.66, w * 0.4, h * 0.28, '#8d6a72', 2)
    } else if (b.art === 'chain') {
      logic(x, y, w, h, col, 16)
      for (let r = 0; r < 7; r++) { const Y = y + 22 + r * (h - 30) / 7; fill(x + 14, Y + 8, w - 28, 3, '#dfe0b0', 0.6); for (let q = 0; q < 20; q++) fill(x + 18 + q * (w - 36) / 20, Y, 14, 19, '#a9bf8c', 0.75) }
      sram(x + w * 0.62, y + h * 0.6, w * 0.33, h * 0.33, '#6f9a86', 3)
    } else {
      logic(x, y, w, h, col, 8)
      for (let i = 0; i < 18; i++) { const X = x + 6 + i * (w - 8) / 18, W = (w - 8) / 18 - 6; fill(X, y + h * 0.5, W, h * 0.46, '#23242e'); for (let f = 0; f < 4; f++) fill(X + 3 + f * W / 4, y + h * 0.52, W / 8, h * 0.42, '#cfd2da'); sram(X + 2, y + 12, W - 4, h * 0.3, '#6f7f98', 1) }
    }
  }
  // top metal power grid over everything
  for (let i = 96; i < 1960; i += 32) { fill(i, 92, 3, 1864, '#f0dcb4', 0.13); fill(92, i, 1864, 3, '#f0dcb4', 0.1) }
  // edge: scribe line, seal ring, input/output cells and bond pads
  const ring = (inset, width, color, a) => { g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = width; g.strokeRect(inset, inset, 2048 - inset * 2, 2048 - inset * 2); g.globalAlpha = 1 }
  ring(6, 14, '#33343c', 1); ring(17, 4, '#cdb383', 0.9); ring(24, 3, '#cdb383', 0.6); ring(58, 54, '#262733', 0.92)

  const o = canvas(1024), s = o.getContext('2d'), V = 102.4
  s.fillStyle = 'rgb(60,92,215)'; s.fillRect(0, 0, 1024, 1024)
  for (const b of CHIP_BLOCKS) { const [rx, rz, rw, rd] = b.rect; s.fillStyle = `rgb(${SURFACE[b.art].join()})`; s.fillRect((rx + 5.05) * V, (rz + 5.05) * V, (rw - 0.1) * V, (rd - 0.1) * V) }
  for (let side = 0; side < 4; side++) for (let i = 0; i < PADS; i++) {
    const a = (i - (PADS - 1) / 2) * PAD_STEP, r = side % 2 ? PAD_R : -PAD_R, [px, pz] = side < 2 ? [a, r] : [r, a]
    const X = (px + 5) * U, Y = (pz + 5) * U
    fill(X - 20, Y - 20, 40, 40, '#14151c'); fill(X - 17, Y - 17, 34, 34, '#d9d6cf'); fill(X - 14, Y - 14, 28, 28, '#c3beb4')
    s.fillStyle = 'rgb(0,105,255)'; s.fillRect(X / 2 - 9, Y / 2 - 9, 18, 18)
  }

  const finish = (from, srgb, n) => {
    let src = from
    if (n < from.width) { src = canvas(n); src.getContext('2d').drawImage(from, 0, 0, n, n) }
    const t = new CanvasTexture(src); if (srgb) t.colorSpace = SRGBColorSpace
    t.anisotropy = anisotropy
    return t
  }
  return { map: finish(c, true, size), surface: finish(o, false, size / 2) }
}

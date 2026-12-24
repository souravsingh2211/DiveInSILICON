import { Color, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, ACESFilmicToneMapping, WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/**
 * Shared base for the 3D scenes: renderer, camera, drag to turn, resize and clean-up.
 * It draws only while the canvas is on screen, and stops when the camera rests and the frame callback returns false.
 * The model never turns by itself: only a drag moves it.
 * Throws if WebGL is not available, so the caller can show a fallback.
 */
export function makeStage(el, { fov = 32, dist, yaw, pitch, minPitch = 0.3, maxPitch = 1.25, lookY = 0, fit = 1.3, studio }) {
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  el.prepend(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(fov, 1, 0.1, 200)
  const pmrem = new PMREMGenerator(renderer)
  const room = studio ? studio() : new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04)
  scene.environment = env.texture
  pmrem.dispose()

  const s = { yaw, pitch, tYaw: yaw, tPitch: pitch, drag: null, moved: 0, visible: false, raf: 0, last: 0, t: 0, far: 1, x: 0, z: 0, zoom: 1, tx: 0, tz: 0, tZoom: 1 }
  let frame = () => {}

  const draw = now => {
    const dt = Math.min(0.05, (now - s.last) / 1000 || 0.016)
    s.last = now; s.t += dt
    const k = reduce ? 1 : 1 - Math.exp(-dt * 7)
    s.yaw += (s.tYaw - s.yaw) * k
    s.pitch += (s.tPitch - s.pitch) * k
    s.x += (s.tx - s.x) * k; s.z += (s.tz - s.z) * k; s.zoom += (s.tZoom - s.zoom) * k
    const d = dist * s.far * s.zoom, y = lookY * s.zoom
    camera.position.set(s.x + Math.sin(s.yaw) * Math.cos(s.pitch) * d, Math.sin(s.pitch) * d + y, s.z + Math.cos(s.yaw) * Math.cos(s.pitch) * d)
    camera.lookAt(s.x, y, s.z)
    camera.updateMatrixWorld()
    const more = frame(dt, s.t) !== false
    renderer.render(scene, camera)
    return more || Math.abs(s.tYaw - s.yaw) + Math.abs(s.tPitch - s.pitch) + Math.abs(s.tx - s.x) + Math.abs(s.tz - s.z) + Math.abs(s.tZoom - s.zoom) > 0.0005
  }
  const loop = now => { s.raf = 0; const more = draw(now); if (s.visible && !reduce && more) s.raf = requestAnimationFrame(loop) }
  const wake = () => { if (s.visible && !s.raf) { s.last = performance.now() - 16; s.raf = requestAnimationFrame(loop) } }

  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    s.far = Math.max(1, fit / camera.aspect)
    camera.updateProjectionMatrix()
    wake()
  }
  const ro = new ResizeObserver(resize); ro.observe(el)
  const io = new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) { s.last = performance.now(); wake() } else { cancelAnimationFrame(s.raf); s.raf = 0 } })
  io.observe(el)

  // sideways drags turn the model; vertical swipes still scroll the page on touch screens
  canvas.style.touchAction = 'pan-y'
  const down = e => { s.drag = [e.clientX, e.clientY]; s.moved = 0; canvas.setPointerCapture?.(e.pointerId) }
  const move = e => {
    if (!s.drag) return
    const dx = e.clientX - s.drag[0], dy = e.clientY - s.drag[1]
    s.drag = [e.clientX, e.clientY]; s.moved += Math.abs(dx) + Math.abs(dy)
    s.tYaw -= dx * 0.008
    if (e.pointerType === 'mouse') s.tPitch = clamp(s.tPitch + dy * 0.006, minPitch, maxPitch)
    wake()
  }
  const up = () => { s.drag = null }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  resize()

  return {
    scene, camera, canvas, renderer, reduce, wake,
    focus(x, z, zoom) { s.tx = x; s.tz = z; s.tZoom = zoom },
    // jumps instead of gliding, for a change of scene
    snap() { s.x = s.tx; s.z = s.tz; s.zoom = s.tZoom },
    wasDrag: () => s.moved > 6,
    dragging: () => !!s.drag && s.moved > 6,
    onFrame: fn => { frame = fn },
    dispose() {
      cancelAnimationFrame(s.raf); s.visible = false; ro.disconnect(); io.disconnect()
      scene.traverse(o => {
        o.geometry?.dispose()
        for (const m of [o.material].flat().filter(Boolean)) { for (const t of ['map', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'bumpMap']) m[t]?.dispose(); m.dispose() }
        if (o.isInstancedMesh || o.isLight) o.dispose()
      })
      room.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
    },
  }
}

export const mix = (a, b, t) => new Color(a).lerp(new Color(b), t)
export { clamp }

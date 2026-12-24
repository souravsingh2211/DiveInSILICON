import {
  BackSide, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFShadowMap, Path, PlaneGeometry, Quaternion, Raycaster, RepeatWrapping, Scene, ShadowMaterial, Shape,
  SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3, Vector4,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CHIP_BLOCKS } from './chipBlocks'
import { dieTextures, PADS, PAD_R, PAD_STEP, random } from './dieTexture'
import { createMicro } from './microScene'
import { makeStage } from './stage'

// Dark photo studio with soft boxes. Metal looks like metal only when it has something to reflect.
function studio() {
  const s = new Scene()
  s.add(new Mesh(new BoxGeometry(60, 60, 60), new MeshBasicMaterial({ color: '#1a1d26', side: BackSide })))
  const lamp = (w, h, x, y, z, power, tint = '#ffffff') => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power * 0.5), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  lamp(26, 12, -10, 20, -18, 5.5, '#fff3e2'); lamp(9, 22, 22, 15, -8, 4, '#dfe9ff'); lamp(24, 8, 12, 17, 20, 4.5); lamp(8, 20, -23, 13, 8, 3.6, '#e6ecff'); lamp(14, 14, 2, 28, 2, 2.2)
  return s
}

function square(half, r, make = Shape) {
  const p = new make(), h = half
  p.moveTo(-h + r, -h); p.lineTo(h - r, -h); p.quadraticCurveTo(h, -h, h, -h + r); p.lineTo(h, h - r); p.quadraticCurveTo(h, h, h - r, h); p.lineTo(-h + r, h); p.quadraticCurveTo(-h, h, -h, h - r); p.lineTo(-h, -h + r); p.quadraticCurveTo(-h, -h, -h + r, -h)
  return p
}
// Flat square plate, optionally with a square hole; top and bottom are heights.
function plate(half, hole, bottom, top, bevel, r = 0.2) {
  const s = square(half - bevel, r)
  if (hole) s.holes.push(square(hole + bevel, 0.12, Path))
  const g = new ExtrudeGeometry(s, { depth: top - bottom - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 })
  return g.rotateX(-Math.PI / 2).translate(0, bottom + bevel, 0)
}

function grain() {
  const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'), d = g.createImageData(n, n), rnd = random(5)
  for (let i = 0; i < d.data.length; i += 4) { const v = 205 + rnd() * 50 - (rnd() > 0.985 ? 70 : 0); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 }
  g.putImageData(d, 0, 0)
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(0.4, 0.4); t.anisotropy = 4
  return t
}

function marking() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96
  const g = c.getContext('2d'); g.fillStyle = '#d8d2c6'; g.font = '600 50px Consolas, "Courier New", monospace'; g.textBaseline = 'middle'; g.fillText('DIVEINSILICON  DS-01  A0', 10, 50)
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8
  return t
}

// Adds two things to the die material: rainbow colours from its fine regular lines, and the light on the chosen block.
function dieShader(u) {
  return shader => {
    Object.assign(shader.uniforms, u)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec4 uSel, uHov; uniform vec3 uTint, uLamp; uniform float uHot;
vec3 band(float w){ vec3 d=(w-vec3(.62,.54,.46))*vec3(13.,14.,16.); return exp(-d*d); }
vec3 grating(float s,float pitch){ vec3 c=vec3(0.); for(int n=1;n<5;n++) c+=band(abs(s)*pitch/float(n))/(.6+.4*float(n)); return c; }
float boxDist(vec2 p,vec4 b){ vec2 q=abs(p-b.xy)-b.zw; return length(max(q,0.))+min(max(q.x,q.y),0.); }`)
      .replace('#include <opaque_fragment>', `
vec3 toEye=normalize(vViewPosition), sumDir=toEye+normalize((viewMatrix*vec4(uLamp,0.)).xyz);
float gx=dot(sumDir,(viewMatrix*vec4(1.,0.,0.,0.)).xyz), gz=dot(sumDir,(viewMatrix*vec4(0.,0.,1.,0.)).xyz), power=texelRoughness.r;
outgoingLight+=(grating(gx,1.3+power*1.6)+grating(gz,1.1+power*1.9))*power*power*.42*(.25+diffuseColor.rgb);
vec2 dp=vec2(vMapUv.x,1.-vMapUv.y)*10.-5.;
float ds=boxDist(dp,uSel), dh=boxDist(dp,uHov), px=max(fwidth(dp.x)+fwidth(dp.y),.012);
outgoingLight*=mix(1.,mix(1.1,.6,smoothstep(-.02,.05,ds)),uHot);
outgoingLight+=uTint*uHot*(1.5*(1.-smoothstep(px*.7,px*1.6,abs(ds)))+.3*exp(-max(ds,0.)*7.)*step(0.,ds)+.035*step(ds,0.));
outgoingLight+=vec3(.8)*(1.-smoothstep(px*.4,px*1.2,abs(dh)));
#include <opaque_fragment>`)
  }
}

const centre = ([x, z, w, d]) => [x + w / 2, z + d / 2]
const OFF = [99, 99, 0, 0]
const area = b => { const [x, z] = centre(b.rect); return [x, z, b.rect[2] / 2 - 0.03, b.rect[3] / 2 - 0.03] }

/**
 * Builds the chip. onSelect(id) runs when a block is clicked; label is an element that follows the selected block.
 * level(n): 0 = whole chip, 1 = the selected block, 2 = the wires and transistors inside it.
 */
export function createChip(el, { selected, onSelect, label }) {
  const st = makeStage(el, { dist: 36, yaw: 0.62, pitch: 0.88, minPitch: 0.4, maxPitch: 1.45, lookY: -1.95, fit: 1.25, studio })
  const { scene, camera, canvas, renderer } = st
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap

  const lamp = new Vector3(-13, 13, 3)
  const key = new DirectionalLight('#fff4e4', 1.9); key.position.copy(lamp); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015; key.shadow.radius = 3
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 })
  const fill = new DirectionalLight('#b9ccff', 1.1); fill.position.set(8, 7, 9); scene.add(key, fill)

  const chip = new Group(); scene.add(chip)
  const add = (geo, mat, cast = true) => { const m = new Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; chip.add(m); return m }

  // ceramic package: base, bonding shelf and raised wall, with gold where the lid would be soldered
  const noise = grain()
  const ceramic = new MeshStandardMaterial({ color: '#4b4650', map: noise, roughnessMap: noise, bumpMap: noise, bumpScale: 0.35, roughness: 0.82, metalness: 0 })
  const gold = new MeshStandardMaterial({ color: '#e9b65c', roughness: 0.3, metalness: 1 })
  add(plate(8.1, 0, -1.35, -0.46, 0.05), ceramic)
  add(plate(7.1, 5.45, -0.5, -0.03, 0.02), ceramic)
  add(plate(8.1, 6.95, -0.46, 0.5, 0.05), ceramic)
  add(plate(5.46, 0, -0.47, -0.42, 0), new MeshStandardMaterial({ color: '#d9a850', roughness: 0.42, metalness: 1 }))
  add(plate(7.42, 7.04, 0.49, 0.525, 0), gold, false)
  const text = add(new PlaneGeometry(5.2, 0.4875).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: marking(), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), false)
  text.position.set(-4.7, 0.505, 7.74)
  const pin1 = new BufferGeometry(); pin1.setAttribute('position', new Float32BufferAttribute([-7.95, 0.508, 7.5, -7.62, 0.508, 7.74, -7.95, 0.508, 7.98], 3)); pin1.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
  add(pin1, new MeshStandardMaterial({ color: '#e9b65c', roughness: 0.35, metalness: 1, side: DoubleSide }), false)

  // die
  const small = Math.min(innerWidth, innerHeight) < 600
  const { map, surface } = dieTextures(small ? 1024 : 2048, Math.min(16, renderer.capabilities.getMaxAnisotropy()))
  add(new BoxGeometry(10, 0.4, 10), new MeshStandardMaterial({ color: '#4a4d57', roughness: 0.28, metalness: 0.85 })).position.y = -0.205
  const uniforms = { uSel: { value: new Vector4(...OFF) }, uHov: { value: new Vector4(...OFF) }, uTint: { value: new Color() }, uLamp: { value: lamp.clone().normalize() }, uHot: { value: 0 } }
  const dieMat = new MeshPhysicalMaterial({ map, roughnessMap: surface, metalnessMap: surface, roughness: 1, metalness: 1, iridescence: 0.45, iridescenceIOR: 1.7, iridescenceThicknessMaximum: 380, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.4, specularIntensity: 0.6 })
  dieMat.onBeforeCompile = dieShader(uniforms)
  const die = add(new PlaneGeometry(10, 10).rotateX(-Math.PI / 2), dieMat, false)

  // gold: ball bonds on the pads, thin wires, fingers on the shelf, contacts down the outside
  const count = PADS * 4, m4 = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pos = new Vector3(), one = new Vector3(1, 1, 1), rnd = random(3), wires = []
  const balls = new InstancedMesh(new SphereGeometry(0.066, 10, 8), gold, count), fingers = new InstancedMesh(new BoxGeometry(0.15, 0.03, 0.95), gold, count), contacts = new InstancedMesh(new BoxGeometry(0.26, 0.9, 0.05), gold, 26 * 4)
  const place = (side, along, r, y) => new Vector3(...(side < 2 ? [along, y, side ? r : -r] : [side === 3 ? r : -r, y, along]))
  for (let side = 0, n = 0; side < 4; side++) {
    for (let i = 0; i < PADS; i++, n++) {
      const f = i - (PADS - 1) / 2, a = f * PAD_STEP, b = f * 0.315, z = 0.5 + rnd() * 0.1
      const at = t => a + (b - a) * t
      const from = place(side, a, PAD_R, 0.03), to = place(side, at(0.8), 6.12, 0), end = place(side, b, 6.48, -0.012)
      balls.setMatrixAt(n, m4.compose(from, q.identity(), pos.set(1, 0.6, 1)))
      const dir = end.clone().sub(place(side, at(0.6), 5.76, -0.012))
      fingers.setMatrixAt(n, m4.compose(place(side, at(0.92), 6.33, -0.018), q.setFromAxisAngle(up, Math.atan2(dir.x, dir.z)), one))
      wires.push(new TubeGeometry(new CatmullRomCurve3([from, place(side, at(0.02), PAD_R + 0.03, z * 0.72), place(side, at(0.16), PAD_R + 0.24, z), place(side, at(0.5), 5.45, z * 0.62), to], false, 'centripetal'), 18, 0.019, 6))
    }
    for (let i = 0; i < 26; i++) contacts.setMatrixAt(side * 26 + i, m4.compose(place(side, (i - 12.5) * 0.565, 8.1, -0.88), q.setFromAxisAngle(up, side < 2 ? 0 : Math.PI / 2), one))
  }
  for (const m of [balls, fingers, contacts]) { m.receiveShadow = true; m.frustumCulled = false; chip.add(m) }
  add(mergeGeometries(wires), new MeshStandardMaterial({ color: '#f3c56d', roughness: 0.22, metalness: 1 }))
  wires.forEach(w => w.dispose())

  const floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.45 })); floor.position.y = -1.36; floor.receiveShadow = true; scene.add(floor)

  const by = Object.fromEntries(CHIP_BLOCKS.map(b => [b.id, b]))
  let sel = selected, hover = null, level = 0, micro = null, microOf = '', shown = 4, timer = 0
  const ray = new Raycaster(), p = new Vector2(), v = new Vector3(), goal = new Vector4(), tint = new Color(), white = new Color('#ffffff')
  uniforms.uSel.value.set(...area(by[sel])); uniforms.uTint.value.set(by[sel].color)
  const pick = e => {
    const r = canvas.getBoundingClientRect()
    p.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2)
    ray.setFromCamera(p, camera)
    const hit = ray.intersectObject(die)[0]?.point
    return hit ? CHIP_BLOCKS.find(({ rect: [x, z, w, d] }) => hit.x >= x && hit.x <= x + w && hit.z >= z && hit.z <= z + d)?.id || null : null
  }
  const setHover = id => { if (level === 2) id = null; if (id === hover) return; hover = id; uniforms.uHov.value.set(...(id && id !== sel ? area(by[id]) : OFF)); canvas.style.cursor = id ? 'pointer' : 'grab'; st.wake() }
  const onMove = e => { if (e.pointerType === 'mouse' && !st.dragging()) setHover(pick(e)) }
  const onLeave = () => setHover(null)
  const onClick = e => { if (level === 2 || st.wasDrag()) return; const id = pick(e); if (id) onSelect(id) }
  canvas.style.cursor = 'grab'
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerleave', onLeave); canvas.addEventListener('click', onClick)

  const aim = () => { const [x, z] = centre(by[sel].rect), on = level === 1; st.focus(on ? x : level === 2 ? -1.5 : 0, on ? z : level === 2 ? 1.1 : 0, [1, 0.42, 0.9][level]) }
  // The picture dips to black for a moment when the scene changes, like turning to another microscope lens.
  const swap = () => {
    if (level === 2 && microOf !== sel) {
      if (micro) { scene.remove(micro.group); micro.dispose() }
      micro = createMicro(by[sel], st.reduce); microOf = sel; micro.layers(shown); scene.add(micro.group)
    }
    if (micro) { micro.group.visible = level === 2; micro.group.position.y = -3 }
    chip.visible = floor.visible = level !== 2
    label.style.visibility = level === 2 ? 'hidden' : ''
    renderer.shadowMap.needsUpdate = true
    aim(); st.snap(); st.wake()
  }
  const go = () => {
    clearTimeout(timer)
    if ((level === 2) === (chip.visible === false) && (level !== 2 || microOf === sel)) { canvas.style.opacity = 1; aim(); st.wake(); return }
    if (st.reduce) { swap(); return }
    canvas.style.opacity = 0
    timer = setTimeout(() => { swap(); canvas.style.opacity = 1 }, 260)
  }
  canvas.style.transition = 'opacity .25s'
  st.onFrame((dt, t) => {
    if (level === 2 && micro?.group.visible) {
      if (micro.frame(dt, t)) renderer.shadowMap.needsUpdate = true
      return true
    }
    const k = st.reduce ? 1 : 1 - Math.exp(-dt * 9), b = by[sel]
    uniforms.uSel.value.lerp(goal.set(...area(b)), k)
    uniforms.uTint.value.lerp(tint.set(b.color).lerp(white, 0.25), k)
    uniforms.uHot.value += (1 - uniforms.uHot.value) * k
    const u = uniforms.uSel.value
    v.set(u.x, 0.02, u.y).project(camera)
    label.style.transform = `translate(${((v.x + 1) / 2 * el.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * el.clientHeight).toFixed(1)}px)`
    label.style.opacity = 1
    return Math.abs(goal.x - u.x) + Math.abs(goal.y - u.y) + Math.abs(goal.z - u.z) + (1 - uniforms.uHot.value) > 0.002
  })
  // the lamp and the chip stand still, so the shadows are drawn once and again only after a change
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true
  st.wake()

  return {
    select(id) { sel = id; uniforms.uHov.value.set(...OFF); go() },
    level(n) { level = n; setHover(null); go() },
    layers(n) { shown = n; micro?.layers(n); st.wake() },
    dispose() { clearTimeout(timer); st.dispose() },
  }
}

import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beetle, box, flat, mesh, rabbit, shadow, texture } from './art.js'
import { boss, drawSprite, sprite } from './sprites.js'
import { makeTrack } from './track.js'
import { BOSS, END, HZ, MAX, RIDE, clamp, distance, gateSide, ghostX, mounted } from './game.js'

const unit = v => clamp(v, 0, 1)
const plane = new T.PlaneGeometry()
const down = -Math.PI / 2

// Bake the rear-facing team uniform once; even a full squad costs one draw call.
function uniform() {
  const parts = []
  function part(color, x, y, z, a, b, c, tilt = 0) {
    const shape = new T.SphereGeometry(1, 10, 7).scale(a, b, c).rotateZ(tilt).translate(x, y, z)
    const rgb = new T.Color(color)
    const colors = new T.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    shape.setAttribute('color', colors)
    parts.push(shape)
  }
  const white = 0xfff6e8, ink = 0x12284b, gold = 0xff6216
  part(ink, 0, .51, 0, .48, .47, .42)
  part(white, 0, 1.16, 0, .59, .53, .56)
  part(ink, 0, 1.22, 0, .632, .166, .59)
  part(gold, 0, .79, 0, .56, .18, .51)
  part(white, 0, .44, .42, .2, .2, .21)
  for (const s of [-1, 1]) {
    part(white, .34 * s, 1.92, -.06, .168, .57, .12, -s * .28)
    part(gold, .578 * s, 1.19, 0, .12, .22, .19)
    part(white, .43 * s, .56, .04, .16, .25, .18)
    part(gold, .26 * s, .157, 0, .19, .15, .22)
  }
  return mergeGeometries(parts)
}

function gatePanel() {
  const group = new T.Group()
  const label = texture(512, () => {})
  const panel = mesh(group, plane, new T.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false, fog: false }), 0, 1.14)
  panel.scale.set(4.06, 2.24, 1)
  panel.renderOrder = 3
  const foot = mesh(group, plane, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0, .035)
  foot.rotation.x = down
  foot.scale.set(3.96, 1.25, 1)
  let previous
  function set(option, selected) {
    const key = option + selected
    if (key === previous) return
    previous = key
    const add = option[0] === '+'
    const accent = add ? '#62f5ff' : '#ffe173'
    const color = add ? '#006fcd' : '#ef4c0c'
    const c = label.image.getContext('2d')
    c.reset()
    c.scale(1, 2)
    c.fillStyle = selected ? '#fff' : '#09234a'
    c.beginPath()
    c.moveTo(0, 256)
    c.lineTo(0, 30)
    c.lineTo(30, 0)
    c.lineTo(482, 0)
    c.lineTo(512, 30)
    c.lineTo(512, 256)
    c.lineTo(490, 256)
    c.lineTo(490, 161)
    c.lineTo(22, 161)
    c.lineTo(22, 256)
    c.fill()
    c.fillStyle = color
    c.fillRect(10, 28, 492, 126)
    c.fillRect(29, 10, 454, 22)
    c.fillStyle = accent
    c.fillRect(31, 11, 450, 7)
    c.fillRect(11, 149, 490, 7)
    c.fillRect(22, 161, 468, 6)
    c.fillStyle = `${color}4a`
    c.fillRect(22, 167, 468, 89)
    c.fillStyle = accent
    for (const x of [4, 495]) c.fillRect(x, 164, 13, 92)
    // A rabbit silhouette reads as "squad" without needing a line of text.
    c.fillStyle = 'white'
    c.beginPath()
    c.ellipse(98, 104, 39, 31, 0, 0, Math.PI * 2)
    c.ellipse(82, 69, 11, 33, -.28, 0, Math.PI * 2)
    c.ellipse(114, 69, 11, 33, .28, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = color
    for (const x of [78, 109]) c.fillRect(x, 99, 8, 11)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = 'italic 900 143px "Barlow Condensed", sans-serif'
    c.fillText(option, 287, 130, 275)
    if (selected) {
      c.beginPath()
      c.moveTo(420, 70)
      c.lineTo(444, 96)
      c.lineTo(468, 70)
      c.strokeStyle = '#fff'
      c.lineWidth = 12
      c.stroke()
    }
    label.needsUpdate = true
    foot.material.color.set(accent)
    foot.material.opacity = selected ? .84 : .28
  }
  return { group, set }
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(54, 1, .1, 105)
  const world = new T.Group()
  scene.add(world, new T.HemisphereLight(0xfffaff, 0x9dafeb, 1.82))
  const sun = new T.DirectionalLight(0xffebc9, 2.12)
  sun.position.set(-7, 11, 2)
  scene.add(sun)
  const track = makeTrack(world)
  let width = 1
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2000000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    width = clamp(camera.aspect * 1.34, .5, 1)
    world.scale.x = width
  }
  resize()
  window.addEventListener('resize', resize)
  const gates = [gatePanel(), gatePanel()]
  for (const gate of gates) world.add(gate.group)

  const lead = rabbit()
  const ride = beetle()
  const giant = boss()
  const lock = sprite('lock', 1.2, scene)
  const heroShadow = shadow(scene, 1.9, .8)
  const ring = mesh(scene, new T.RingGeometry(.68, .74, 48), flat(0xffd147))
  ring.rotation.x = down
  scene.add(lead.root, ride.root, giant.root)
  const troop = uniform()
  const ghost = mesh(scene, troop, new T.MeshBasicMaterial({ color: 0x6ef4ff, transparent: true, opacity: .55 }))
  const batches = []
  const transform = new T.Object3D()
  const tint = new T.Color()
  function batch(geo, material, n) {
    const items = new T.InstancedMesh(geo, material, n)
    items.frustumCulled = false
    scene.add(items)
    batches.push(items)
    return (x, y, z, size, h = size, d = size, tilt = 0, angle = 0, color) => {
      if (items.count >= n) return
      transform.position.set(x * width, y, -z)
      transform.rotation.set(tilt, 0, angle)
      transform.scale.set(size, h, d)
      transform.updateMatrix()
      if (color !== undefined) items.setColorAt(items.count, tint.setHex(color))
      items.setMatrixAt(items.count++, transform.matrix)
    }
  }
  const runners = batch(troop, new T.MeshLambertMaterial({ vertexColors: true }), MAX)
  const shadows = batch(plane, heroShadow.material.clone(), 140)
  const patch = batch(box(1, 1, 1), flat(0x6bffed), 100)
  const glint = batch(box(1, 1, 1), flat(0xfffaf2), 100)
  const chips = batch(box(.12, .12, .12), flat(0xffffff), 220)
  const armies = {}
  for (const kind of ['bug', 'flaky', 'critical']) {
    armies[kind] = [0, 1].map(frame => batch(plane, new T.MeshBasicMaterial({
      map: drawSprite(kind, frame), alphaTest: .3
    }), 84))
  }
  const warning = batch(plane, new T.MeshBasicMaterial({ color: 0xff193c, transparent: true, opacity: .48, depthWrite: false }), 5)
  const border = batch(plane, flat(0xff5552), 10)
  const signal = batch(new T.OctahedronGeometry(.25), flat(0xff4030), 5)
  const safe = mesh(world, plane, new T.MeshBasicMaterial({ color: 0x45ffb4, transparent: true, opacity: .42, depthWrite: false }))
  safe.rotation.x = down
  safe.scale.set(2.1, 13, 1)
  const record = mesh(world, box(.2, .95, .18), flat(0xfaff53))
  const burstColors = [0xffba32, 0xfff9d0, 0x32efcc]

  function squad(run, t, reduced, scarf) {
    const { tick, x } = run
    const age = tick - (run.rideEnd - RIDE)
    const left = run.rideEnd - tick
    const riding = mounted(run)
    const scale = Math.sqrt(width)
    const grow = riding ? unit(Math.min(age, left) / 14) : 0
    const hop = reduced ? .15 : Math.abs(Math.sin(t * 10.5))
    const drift = clamp((run.x - ghostX(run.trace, tick - 3)) * 1.5 || 0, -1, 1)
    const launch = riding && left < 20 && !reduced ? .72 * Math.sin(left / 20 * Math.PI) : 0
    lead.root.scale.setScalar(.62 * scale)
    lead.root.position.set(x * width, .27 * hop * (1 - grow) + grow * .76 + launch, 0)
    lead.root.rotation.set(.06, Math.PI - drift * .21, drift * .16)
    lead.scarf.color.setHex(scarf.color)
    lead.trim.color.setHex(scarf.trim)
    lead.animate(t, hop * (1 - grow), drift)
    ride.root.visible = riding
    ride.root.position.set(x * width, 0, 0)
    ride.animate(t, grow, width)
    ride.root.scale.multiplyScalar(.74)
    heroShadow.position.x = x * width
    ring.position.set(x * width, .062, 0)
    ring.material.color.setHex(run.shieldEnd > tick || riding ? 0x64ffee : 0xffc327)
    ring.scale.setScalar(scale * (riding ? 1.5 : 1))
    const cols = Math.min(9, Math.ceil(Math.sqrt(2 * (run.squad - 1))))
    for (let i = 0; i < run.squad - 1; i++) {
      const row = Math.floor(i / cols)
      const offset = (i % cols) - (Math.min(cols, run.squad - 1 - row * cols) - 1) / 2
      const tail = ghostX(run.trace, tick - 3 - row * 2)
      const spread = (cols - 1) * .32
      const rx = clamp(tail, -3.63 + spread, 3.63 - spread) + offset * .64
      const z = -1.04 - row * .61 - .11 * (i % 2)
      const step = Math.abs(Math.sin(t * 11 - row * .8 + i * .13))
      runners(rx, .19 * step, z, .324 * scale)
      shadows(rx, .027, z, .76 * scale, .61, 1, down)
    }
    ghost.visible = !!run.challenge
    if (ghost.visible) {
      ghost.scale.setScalar(.54 * scale)
      ghost.position.set(ghostX(run.challenge.trace, tick) * width, .3 * hop, -.5)
    }
  }

  function draw(run, time, home, reduced, scarf, bestAt) {
    const tick = run.tick
    const t = reduced ? 0 : time
    for (const items of batches) items.count = 0
    const d = home ? t * 3.8 : distance(tick)
    track(d, home)
    const portrait = unit((.86 - camera.aspect) / .42)
    const drift = (1 - portrait) * run.x * .13
    camera.position.set(home ? -1.6 : drift, home ? 2.8 : 5.55 + portrait * 1.41, home ? 7 : 8.63 + portrait * 1.7)
    camera.rotation.set(home ? -.16 : -.385 - portrait * .016, home ? -.06 : 0, home ? -.078 : 0)
    if (home) return renderer.render(scene, camera)
    squad(run, t, reduced, scarf)

    const gate = run.gates[run.nextGate]
    const ahead = gate ? distance(gate.tick) - d : Infinity
    gates.forEach(({ group, set }, i) => {
      group.visible = ahead < 29
      if (!group.visible) return
      set(gate.options[i], gateSide(run.x) === i)
      group.position.set(i ? 2.06 : -2.06, 0, -ahead)
      group.scale.y = (.74 + width * .27) * (1 + .016 * ahead)
    })
    for (const b of run.bugs) {
      const kind = b.critical ? 'critical' : b.type === 2 ? 'flaky' : 'bug'
      const stride = reduced ? 0 : Math.sin(t * 19 + b.phase)
      const size = (b.critical ? 1.26 : .82) * Math.sqrt(width)
      armies[kind][stride > 0 ? 1 : 0](b.x, size * .47 + .08 * Math.abs(stride), b.z,
        size, size, 1, camera.rotation.x, stride * .07, b.flash > tick ? 0xffb335 : 0xffffff)
      shadows(b.x, .025, b.z, size * 1.32, size * .8, 1, down)
    }
    for (const p of run.pulses) {
      patch(p.x, .36, p.z, .112, .09, .65)
      glint(p.x, .38, p.z + .22, .063, .083, .45)
    }
    for (const m of run.warnings) {
      const u = (m.tick - tick) / 52
      const len = m.z + 2
      warning(m.x, .043, len / 2 - 1.5, m.radius * 2 * width, len, 1, down)
      for (const sign of [-1, 1]) border(m.x + sign * m.radius, .05, len / 2 - 1.5, .05, len, 1, down)
      signal(m.x + (m.from - m.x) * u, .55 + Math.sin(u * Math.PI) * 1.22, u * m.z, 1.2, 1.2, 1.2, t * 6)
    }
    for (const e of run.events) {
      const u = (tick - e.tick) / 24
      if (u >= 1 || reduced) continue
      const wide = ['join', 'lock', 'ride', 'hurt'].includes(e.type)
      for (let i = 0; i < (wide ? 19 : 5); i++) {
        const angle = i * 2.4 + e.x
        const r = u * (wide ? 2.36 : .77)
        const s = (1 - u) * (wide ? 1.6 : 1)
        chips(e.x + Math.cos(angle) * r, .22 + Math.sin(u * Math.PI) * (.75 + i % 3 * .27),
          e.z + Math.sin(angle) * r - u * 1.6, s, s, s, angle, u * 6, e.type === 'hurt' ? 0xff3246 : burstColors[i % 3])
      }
    }
    const next = run.locks[run.nextLock]
    giant.root.visible = tick >= BOSS - 36 && tick < END - 40
    if (giant.root.visible) {
      giant.root.position.set(.47 * Math.sin(t * 3), .12 + .15 * Math.sin(t * 7), -13)
      giant.root.scale.setScalar(unit((END - 40 - tick) / 24) * unit((tick - BOSS + 36) / 31))
      const last = run.events.find(e => e.type === 'lock')
      giant.animate(t, run.broken, last ? (tick - last.tick) / HZ : 1)
    }
    safe.visible = lock.visible = tick >= BOSS && !!next
    if (safe.visible) {
      safe.position.set(next.x, .044, -5.5)
      lock.position.set(next.x * width, .65, -(next.tick - tick) * .127)
    }
    record.visible = !!bestAt && tick < bestAt && bestAt - tick < 85
    if (record.visible) record.position.set(-4.07, .73, d - distance(bestAt))
    for (const items of batches) {
      items.instanceMatrix.needsUpdate = true
      if (items.instanceColor) items.instanceColor.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  return draw
}

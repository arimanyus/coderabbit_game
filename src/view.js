import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beetle, box, flat, mesh, rabbit, shadow, texture } from './art.js'
import { createBoss } from './bosses.js'
import { airTraffic } from './air.js'
import { drawSprite, sprite } from './sprites.js'
import { makeTrack } from './track.js'
import { BLAST, END, HOLD, HZ, MAX, PIGGYBACK, RECRUITS, RIDE, clamp, currentBoss, distance, gateSide, ghostX, lockRadius, lockX, mounted, protectedTeam, rushing } from './game.js'

const unit = v => clamp(v, 0, 1)
const plane = new T.PlaneGeometry()
const down = -Math.PI / 2

// One instanced draw per pose. Riders sit astride the carrier with their paws up.
function uniform(rider = false) {
  const parts = [], colors = [], dyes = []
  function part(color, x, y, z, a, b, c, tilt = 0) {
    const shape = (a < .4 ? new T.SphereGeometry(1, 7, 5) : new T.SphereGeometry(1, 10, 7))
      .scale(a, b, c).rotateZ(tilt).translate(x, y, z)
    const count = shape.attributes.position.count
    const dye = typeof color === 'string'
    if (dye) dyes.push({ key: color, start: colors.length / 3, count })
    const rgb = new T.Color(dye ? 0xffffff : color)
    for (let i = 0; i < count; i++) colors.push(rgb.r, rgb.g, rgb.b)
    parts.push(shape)
  }
  const white = 0xfff6e8, ink = 0x12284b
  part(ink, 0, .51, 0, .48, .47, .42)
  part(white, 0, 1.16, 0, .59, .53, .56)
  part(rider ? 0xffb413 : 'color', 0, 1.22, 0, .642, rider ? .31 : .204, .608)
  part(rider ? 0xfff491 : 'trim', 0, 1.24, 0, .65, .053, .617)
  part('color', 0, .79, 0, .56, .18, .51)
  part('color', -.37, .66, .48, .38, .12, .1, .43)
  part(white, 0, .44, .42, .2, .2, .21)
  for (const s of [-1, 1]) {
    part(white, .34 * s, 1.92, -.06, .168, .57, .12, -s * (rider ? .54 : .28))
    part(ink, .578 * s, 1.19, 0, .12, .22, .19)
    if (rider) {
      part(white, .71 * s, .87, .04, .16, .41, .16, -.74 * s)
      part('color', .52 * s, .08, -.08, .17, .23, .28)
    } else {
      part(white, .43 * s, .56, .04, .16, .25, .18)
      part('color', .26 * s, .157, 0, .19, .15, .22)
    }
  }
  const geometry = mergeGeometries(parts)
  const paint = new T.Float32BufferAttribute(colors, 3)
  geometry.setAttribute('color', paint)
  let current
  function dress(scarf) {
    if (current === scarf) return
    current = scarf
    for (const { key, start, count } of dyes) {
      const rgb = new T.Color(scarf[key])
      for (let i = start; i < start + count; i++) paint.setXYZ(i, rgb.r, rgb.g, rgb.b)
    }
    paint.needsUpdate = true
  }
  return { geometry, dress }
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
    c.font = '136px "Luckiest Guy", sans-serif'
    c.save()
    c.translate(279, 142)
    c.fillText(option, 0, 0, 248)
    c.restore()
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
  scene.add(camera)
  const renderTrack = makeTrack(world, camera, renderer)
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
  const fly = airTraffic(scene)
  const bosses = new Map()
  const lock = sprite('lock', 1.2, scene)
  const decoy = sprite('decoy', 1.28, scene)
  const heroShadow = shadow(scene, 1.9, .8)
  const ring = mesh(scene, new T.RingGeometry(.68, .74, 48), flat(0xffd147))
  ring.rotation.x = down
  const field = mesh(scene, new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x39ffcc, transparent: true, opacity: .17, depthWrite: false }))
  const rim = mesh(scene, new T.TorusGeometry(1, .027, 6, 48), flat(0x66ffdb))
  rim.rotation.x = down
  const scan = mesh(world, box(8.5, .12, .23), flat(0x9dffeb))
  scene.add(lead.root, ride.root)
  const troop = uniform()
  const rider = uniform(true)
  const ghost = mesh(scene, troop.geometry, new T.MeshBasicMaterial({ color: 0x6ef4ff, transparent: true, opacity: .55 }))
  const batches = []
  const transform = new T.Object3D()
  const tint = new T.Color()
  function batch(geo, material, n) {
    const items = new T.InstancedMesh(geo, material, n)
    items.instanceMatrix.setUsage(T.DynamicDrawUsage)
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
  const fabric = new T.MeshLambertMaterial({ vertexColors: true })
  const runners = batch(troop.geometry, fabric, MAX)
  const riders = batch(rider.geometry, fabric, RECRUITS)
  const shadows = batch(plane, heroShadow.material.clone(), 140)
  const patch = batch(box(1, 1, 1), flat(0xffffff), 100)
  const glint = batch(box(1, 1, 1), flat(0xfffaf2), 100)
  const chips = batch(box(.12, .12, .12), flat(0xffffff), 220)
  const armies = {}
  for (const kind of ['bug', 'flaky', 'critical', 'wasp', 'bulwark', 'leech', 'splitter', 'bit', 'diver']) {
    armies[kind] = [0, 1].map(frame => batch(plane, new T.MeshBasicMaterial({
      map: drawSprite(kind, frame), alphaTest: .3
    }), 84))
  }
  const carrot = batch(plane, new T.MeshBasicMaterial({ map: drawSprite('carrot'), alphaTest: .3, fog: false }), 10)
  const cross = batch(plane, new T.MeshBasicMaterial({ map: drawSprite('decoy'), alphaTest: .3 }), 16)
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
    const drift = tick ? clamp((run.x - ghostX(run.trace, tick - 3)) * 1.5, -1, 1) : 0
    const launch = riding && left < 20 && !reduced ? .72 * Math.sin(left / 20 * Math.PI) : 0
    lead.root.scale.setScalar(.62 * scale)
    lead.root.position.set(x * width, .27 * hop * (1 - grow) + grow * .76 + launch, 0)
    lead.root.rotation.set(.06, Math.PI - drift * .21, drift * .16)
    lead.scarf.color.setHex(scarf.color)
    lead.trim.color.setHex(scarf.trim)
    troop.dress(scarf)
    rider.dress(scarf)
    lead.animate(t, hop * (1 - grow), drift)
    ride.root.visible = riding
    ride.root.position.set(x * width, 0, 0)
    if (riding) {
      ride.animate(t, grow, width)
      ride.root.scale.multiplyScalar(.74)
    }
    heroShadow.position.x = x * width
    ring.position.set(x * width, .062, 0)
    ring.material.color.setHex(rushing(run) ? 0xff7a17 : protectedTeam(run) ? 0x64ffee : 0xffc327)
    ring.scale.setScalar(scale * (riding ? 1.5 : 1))
    const cols = clamp(Math.ceil(Math.sqrt(2 * (run.squad - 1))), 1, 9)
    const spacing = run.squad - 1 > 4 * cols ? .46 : .61
    const seats = run.squad > 9 ? [0, 8, 2, 6, 4] : [0, 1, 2, 3, 4]
    for (let i = 0; i < run.squad - 1; i++) {
      const row = Math.floor(i / cols)
      const offset = (i % cols) - (Math.min(cols, run.squad - 1 - row * cols) - 1) / 2
      const tail = tick ? ghostX(run.trace, tick - 3 - row * 2) : x
      const spread = (cols - 1) * .32
      const edge = (width < 1 ? 3.16 : 3.63) - spread
      const rx = clamp(tail, -edge, edge) + offset * .64
      const z = -1.04 - row * spacing - .11 * (i % 2)
      const step = Math.abs(Math.sin(t * 11 - row * .8 + i * .13))
      const y = .19 * step
      runners(rx, y, z, .324 * scale)
      shadows(rx, .027, z, .76 * scale, .61, 1, down)
      const seat = seats.indexOf(i)
      if (seat >= 0 && seat < run.riders) {
        const left = run.riderEnd - tick
        const leap = reduced ? 1 : unit(Math.min(PIGGYBACK - left - seat * 2, left) / 14)
        const lift = .56 + .66 * Math.sin(leap * Math.PI)
        const size = .36 * scale * unit(leap * 3)
        riders(rx, y + lift * scale, z - .06, size, size, size, 0, .13 * Math.sin(t * 8 + i))
      }
    }
    ghost.visible = !!run.challenge
    if (ghost.visible) {
      ghost.scale.setScalar(.54 * scale)
      ghost.position.set(ghostX(run.challenge.trace, tick) * width, .3 * hop, -.5)
    }
  }

  function draw(run, reduced, scarf, bestAt) {
    const tick = run.tick
    const t = reduced ? 0 : tick / HZ
    for (const items of batches) items.count = 0
    const d = distance(tick, run.chip)
    const fight = currentBoss(run)
    const secure = !fight && tick < run.secureEnd
    const portrait = unit((.86 - camera.aspect) / .42)
    const drift = (1 - portrait) * run.x * .13
    camera.position.set(drift, 5.55 + portrait * 1.41, 8.63 + portrait * 1.7)
    camera.rotation.set(-.385 - portrait * .016, 0, 0)
    for (const boss of bosses.values()) boss.root.visible = false
    fly(run, t, width)
    squad(run, t, reduced, scarf)
    field.visible = rim.visible = secure
    const age = tick - (run.secureEnd - 3 * HZ)
    scan.visible = secure && age < 36 && !reduced
    if (!reduced) {
      const kick = secure ? age : run.chip > 1 ? tick : 36
      camera.position.z += .84 * Math.sin(Math.PI * unit(kick / 36))
    }
    if (secure) {
      const spread = reduced ? 1 : unit(Math.min(age + 1, run.secureEnd - tick) / 12)
      const size = (2.1 + Math.min(run.squad / 18, 1)) * Math.sqrt(width) * spread
      field.scale.set(size, 2.48 * spread, size * 1.2)
      field.position.set(run.x * width * .76, .06, 1.08)
      rim.position.copy(field.position)
      rim.scale.set(size, size * 1.2, 1)
      scan.position.set(0, .52, -age * .86)
    }

    const gate = run.gates[run.nextGate]
    const ahead = gate ? distance(gate.tick, run.chip) - d : Infinity
    gates.forEach(({ group, set }, i) => {
      group.visible = ahead < 29 && (!fight || fight.next === fight.locks.length)
      if (!group.visible) return
      set(gate.options[i], gateSide(run.x) === i)
      group.position.set(i ? 2.06 : -2.06, 0, -ahead)
      const rise = fight && !reduced ? T.MathUtils.smoothstep(tick - fight.locks.at(-1).tick, 0, 12) : 1
      group.scale.y = (.42 + width * .58) * (1 + .006 * ahead) * rise
    })
    for (const item of run.pickups) {
      const z = distance(item.tick, run.chip) - d
      if (z > 27) break
      const size = 1.08 * Math.sqrt(width)
      carrot(item.x, .75 + Math.sin(7 * t + item.tick) * .11, z, size, size, 1, camera.rotation.x, .14 * Math.sin(t * 8))
      shadows(item.x, .025, z, size, size * .8, 1, down)
    }
    for (const b of run.bugs) {
      const stride = reduced ? 0 : Math.sin(t * 19 + b.phase)
      const size = (b.critical ? 1.45 : b.armor || b.kind === 'splitter' ? 1.22 : b.kind === 'bit' ? .58 : .94) * Math.sqrt(width)
      const fall = b.age < b.fall ? 1 - b.age / b.fall : 0
      const lift = b.kind === 'wasp' ? .46 : b.kind === 'leech' ? .38 * Math.abs(stride) : fall * 2.7
      const height = size * .47 + .08 * Math.abs(stride) + lift
      armies[b.kind][stride > 0 ? 1 : 0](b.x, height, b.z,
        size, size, 1, camera.rotation.x, stride * .07, b.flash > tick ? 0xffb335 : 0xffffff)
      shadows(b.x, .025, b.z, size * 1.32, size * .8, 1, down)
    }
    for (const p of run.pulses) {
      const color = p.boost ? 0xff8b16 : run.riders ? 0xffcf32 : 0x6bffed
      patch(p.x, .36, p.z, p.boost ? .22 : .112, .09, p.boost ? 1.2 : .65, 0, 0, color)
      glint(p.x, .38, p.z + .22, .063, .083, .45)
    }
    for (const m of run.warnings) {
      const u = (m.tick - tick) / m.delay
      const len = m.z + 2
      warning(m.x, .043, len / 2 - 1.5, m.radius * 2 * width, len, 1, down)
      for (const sign of [-1, 1]) border(m.x + sign * m.radius, .05, len / 2 - 1.5, .05, len, 1, down)
      const size = m.heavy ? 2.4 : 1.2
      signal(m.x + (m.from - m.x) * u, .55 + Math.sin(u * Math.PI) * 1.22, u * m.z, size, size, size, t * 6)
    }
    for (const e of run.events) {
      const u = (tick - e.tick) / 24
      if (u >= 1 || reduced) continue
      const wide = ['join', 'lock', 'ride', 'hurt', 'life', 'chip', 'secure', 'rush', 'supply', 'block'].includes(e.type)
      for (let i = 0; i < (wide ? 19 : 5); i++) {
        const angle = i * 2.4 + e.x
        const r = u * (wide ? 2.36 : .77)
        const s = (1 - u) * (wide ? 1.6 : 1)
        chips(e.x + Math.cos(angle) * r, .22 + Math.sin(u * Math.PI) * (.75 + i % 3 * .27),
          e.z + Math.sin(angle) * r - u * 1.6, s, s, s, angle, u * 6, ['life', 'hurt'].includes(e.type) ? 0xff3246 : burstColors[i % 3])
      }
    }
    const next = fight?.locks[fight.next]
    if (fight) {
      if (!bosses.has(fight.name)) {
        const actor = createBoss(fight.name)
        bosses.set(fight.name, actor)
        scene.add(actor.root)
      }
      const giant = bosses.get(fight.name)
      const king = fight.name === 'Kernel King'
      const scale = king ? .135 : fight.name === 'Glitchwing' ? .205 : .17
      const cue = T.MathUtils.smoothstep(tick, fight.start - 1, fight.start + 21)
        * (1 - T.MathUtils.smoothstep(tick, fight.locks.at(-1).tick, fight.end))
      giant.root.visible = true
      const drift = fight.name === 'Rotor Rex' ? Math.sin(t * 4) * 1.1 : .32 * Math.sin(t * 3)
      giant.root.position.set(drift, 1.93 + .16 * Math.sin(t * 7), -12.5)
      giant.root.scale.setScalar(scale * cue * (1 - fight.broken * .055))
      const hit = run.events.findLast(e => e.type === 'lock')
      giant.pose(t, hit && !reduced ? unit(1 - (tick - hit.tick) / 14) : 0)
      shadows(0, .03, 12.5, 6 * cue, 2.5 * cue, 1, down)
    }
    const bombing = fight?.name === 'Rotor Rex'
    const wall = fight?.name === 'Fork Bomb'
    safe.visible = !!next && !bombing
    lock.visible = safe.visible && !wall
    decoy.visible = !!next && fight.name === 'Kernel King'
    if (next && (bombing || wall)) {
      const zones = bombing ? [[next.target - BLAST, next.target + BLAST]]
        : [[-4, next.x - lockRadius(run)], [next.x + lockRadius(run), 4]]
      const z = Math.min(10, (next.tick - tick) * .17)
      for (const [left, right] of zones) {
        const lo = Math.max(-4, left), hi = Math.min(4, right)
        warning((lo + hi) / 2, .04, 5, (hi - lo) * width, 12, 1, down)
        for (const x of [lo, hi]) border(x, .055, 5, .065, 12, 1, down)
        const markers = Math.ceil((hi - lo) / 1.15)
        for (let i = 0; i < markers; i++) {
          const x = lo + (hi - lo) * (i + .5) / markers
          if (bombing) armies.diver[0](x, .5 + z * .27, z, 1.1 * Math.sqrt(width), 1, 1, camera.rotation.x)
          else cross(x, .6, z, .91 * Math.sqrt(width), 1, 1, camera.rotation.x)
        }
      }
    }
    if (safe.visible) {
      const x = lockX(fight, next, tick)
      const snow = fight.arena === 'frost'
      safe.material.color.setHex(snow ? 0x009852 : 0x45ffb4)
      safe.scale.x = lockRadius(run) * 2
      safe.material.opacity = snow ? .82 : .56 + .42 * next.held / HOLD
      safe.position.set(x, .044, -5.5)
      lock.position.set(x * width, .65, -(next.tick - tick) * .127)
      decoy.position.set(-x * width, .65, lock.position.z)
    }
    const target = bestAt - (run.chip - 1) * END
    record.visible = target <= END && tick < target && target - tick < 85
    if (record.visible) record.position.set(-4.07, .73, d - distance(target, run.chip))
    for (const items of batches) {
      items.visible = items.count > 0
      if (!items.visible) continue
      items.instanceMatrix.addUpdateRange(0, items.count * 16)
      items.instanceMatrix.needsUpdate = true
      if (items.instanceColor) {
        items.instanceColor.addUpdateRange(0, items.count * 3)
        items.instanceColor.needsUpdate = true
      }
    }
    renderTrack(run, d, secure, t, reduced)
  }
  return draw
}

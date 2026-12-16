import * as T from 'three'
import { mesh, texture } from './art.js'
import { ARENA_KINDS, makeArena } from './arenas.js'
import { sceneryPass } from './ascii.js'
import { distance, END, random } from './game.js'
import { arenaTransition } from './staging.js'

// A continuous PCB under the raised data bus. Each diagonal trace ends in a plated via.
function traces(c, size) {
  const rand = random(170)
  c.scale(size / 1024, size / 1024)
  c.fillStyle = '#09575a'
  c.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 32; i++) {
    const x = i * 32 + 16
    const y = 64 + 128 * Math.floor(rand() * 4)
    const end = y + 192 + rand() * 240
    const shift = i % 8 < 4 ? 88 : -88
    c.strokeStyle = ['#0f7978', '#349792', '#4db8a7', '#d39746'][i % 4]
    c.lineWidth = 7
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, y)
    c.lineTo(x + shift, y + 88)
    c.lineTo(x + shift, end)
    c.moveTo(x, end + 64)
    c.lineTo(x, 1024)
    c.stroke()
    for (const [a, b] of [[x + shift, end], [x, end + 64]]) {
      c.fillStyle = '#053943'
      c.beginPath()
      c.arc(a, b, 10, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
  }
}

function bus(c, s) {
  c.scale(s / 1024, s / 1024)
  c.fillStyle = '#1d2c44'
  c.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 8; i++) {
    const y = i * 128
    c.fillStyle = '#243650'
    c.fillRect(104, y + 3, 816, 122)
    c.fillStyle = '#2e415c'
    c.fillRect(126, y + 5, 772, 3)
    c.fillRect(508, y + 44, 8, 40)
  }
  for (let side = 0; side < 2; side++) {
    c.fillStyle = '#0e1a2e'
    c.fillRect(0, 0, 86, 1024)
    c.fillStyle = '#e39940'
    c.fillRect(83, 0, 5, 1024)
    for (let y = 0; y < 1024; y += 64) {
      c.fillStyle = y % 256 ? '#d6934a' : '#ffcd6e'
      c.fillRect(13, y + 4, 54, 41)
      c.fillStyle = '#ffe6a3'
      c.fillRect(16, y + 6, 48, 6)
    }
    for (let y = 0; y < 1024; y += 512) {
      c.strokeStyle = '#38627a'
      c.lineWidth = 4
      for (let i = 0; i < 3; i++) {
        const x = 110 + i * 24
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x, y + 136)
        c.lineTo(x + 56, y + 192)
        c.lineTo(x + 56, y + 365 - i * 32)
        c.stroke()
        c.beginPath()
        c.arc(x + 56, y + 375 - i * 32, 9, 0, Math.PI * 2)
        c.stroke()
      }
    }
    c.translate(1024, 0)
    c.scale(-1, 1)
  }
}

function components(material) {
  const block = new T.Group()
  const parts = [[], []]
  const box = (color, x, y, z, w, h, d) => parts[0].push({ color, x, y, z, w, h, d })
  const can = (color, x, y, z, r, h) => parts[1].push({ color, x, y, z, w: r, h, d: r })
  const ink = 0x111e31, steel = 0x8096a8, gold = 0xe7953b, ceramic = 0xf8e6bd
  box(ink, 0, -.45, 0, 8.74, .88, 72)
  for (const side of [-1, 1]) {
    const edge = side * 4.4
    box(ink, edge, -.26, 0, .24, .92, 72)
    box(0x39efc8, edge, .19, 0, .16, .048, 72)
    for (let z = -36; z < 36; z += 1.5) {
      box(gold, side * 4.82, -.37, z, .78, .14, .48)
      box(gold, side * 5.2, -.55, z, .16, .5, .48)
    }
    for (let i = 0; i < 6; i++) {
      const z = i * 12 - 30
      const x = side * 7.85
      box(ink, x, -.57, z, 3.58, .6, 4.4)
      box(0x243451, x, -.03, z, 3.24, .6, 4.1)
      box(0x0e172a, x, .3, z, 2.84, .18, 3.5)
      box(0x396176, x, .41, z, 1.98, .05, 2.36)
      for (let j = 0; j < 10; j++) {
        const pin = z - 1.8 + j * .4
        box(gold, x - side * 1.94, -.59, pin, .64, .22, .19)
        box(0xffcd72, x - side * 1.79, -.33, pin, .38, .43, .19)
      }
      for (let j = 0; j < 4; j++) {
        box(i % 2 ? 0x62ffe4 : gold, x, .45, z - .6 + .4 * j, 1.45, .08, .13)
      }
      for (let j = 0; j < 2; j++) {
        const a = side * (6.4 + j * 1.95), b = z + 4.36
        const h = (i + j) % 2 ? 2.45 : 1.85
        can(ink, a, h / 2 - .8, b, .77, h)
        can(side === 1 ? 0x196080 : 0x244876, a, h / 2 - .72, b, .78, h - .32)
        can(steel, a, h - .78, b, .72, .22)
        can(0xd6e3e0, a, h - .66, b, .6, .04)
        box(steel, a, h - .63, b, .07, .02, 1)
        box(steel, a, h - .63, b, 1, .02, .07)
      }
      const bank = side * 13.25
      box(ink, bank, -.5, z, 4.76, .65, 8)
      for (let j = 0; j < 8; j++) {
        const a = bank + (j - 3.5) * .54
        const h = i % 2 ? 2.8 : 1.6
        box(0x356080, a, h / 2 - .25, z, .28, h, 7.6)
        box(0x84c0ca, a, h - .22, z, .29, .08, 7.6)
      }
      for (let j = 0; j < 5; j++) {
        const a = side * (5.73 + j * .86)
        box(steel, a, -.62, z - 4.46, .49, .28, 1.11)
        box(j === 2 ? 0xff6423 : ceramic, a, -.54, z - 4.46, .52, .34, .73)
      }
    }
  }
  const transform = new T.Object3D()
  const tint = new T.Color()
  parts.forEach((list, i) => {
    const geo = i ? new T.CylinderGeometry(1, 1, 1, 10) : new T.BoxGeometry()
    const batch = new T.InstancedMesh(geo, material, list.length)
    list.forEach(({ color, x, y, z, w, h, d }, index) => {
      transform.position.set(x, y, z)
      transform.scale.set(w, h, d)
      transform.updateMatrix()
      batch.setMatrixAt(index, transform.matrix)
      batch.setColorAt(index, tint.setHex(color))
    })
    batch.matrixAutoUpdate = false
    batch.updateMatrix()
    block.add(batch)
  })
  return block
}

export function makeTrack(world, camera, renderer) {
  const scene = world.parent
  const dissolve = sceneryPass(renderer)
  const maxAniso = Math.min(2, renderer.capabilities.getMaxAnisotropy())
  // Layer 1 holds just the surroundings. Normally both layers draw together.
  camera.layers.enable(1)
  for (const item of scene.children) if (item.isLight) item.layers.enable(1)
  const horizons = ['#225a71', '#3a4892', '#a4563c']
  const skies = horizons.map(color => {
    const map = texture(256, (c, s) => {
      const sky = c.createLinearGradient(0, 0, 0, s * .36)
      sky.addColorStop(0, '#06142e')
      sky.addColorStop(.82, color)
      c.fillStyle = sky
      c.fillRect(0, 0, s, s)
      const rand = random(287)
      for (let i = 0; i < 180; i++) {
        c.fillStyle = i % 4 ? '#71eded50' : '#ffc97188'
        c.fillRect(rand() * s, rand() * s * .26, 1.5, 1.5)
      }
    })
    map.generateMipmaps = false
    map.minFilter = T.LinearFilter
    return map
  })
  scene.fog = new T.Fog(0x225a71, 14, 54)
  const a = components(new T.MeshLambertMaterial()), b = a.clone()
  world.add(a, b)
  for (const block of [a, b]) block.traverse(item => item.layers.set(1))
  function print(w, y, z, depth, map) {
    const plane = mesh(world, new T.PlaneGeometry(w, depth), new T.MeshBasicMaterial({ map }), 0, y, z)
    plane.rotation.x = -Math.PI / 2
    return plane
  }
  const floor = texture(512, traces)
  const surface = texture(512, bus)
  for (const map of [floor, surface]) {
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = maxAniso
  }
  floor.repeat.set(6, 8)
  surface.repeat.set(1, 8)
  const pcb = print(72, -.8, -36, 96, floor)
  pcb.layers.set(1)
  pcb.matrixAutoUpdate = false
  pcb.updateMatrix()
  const road = print(8.66, 0, -36, 96, surface)
  road.matrixAutoUpdate = false
  road.updateMatrix()
  const key = print(8.28, .02, 0, 5, texture(256, c => {
    c.scale(.5, .5)
    c.fillStyle = '#7df5bb'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#092240'
    for (const y of [0, 448]) for (let j = 0; j < 16; j++) c.fillRect(32 * j, y + j % 2 * 32, 32, 32)
  }))
  document.fonts.ready.then(() => {
    const map = key.material.map
    const c = map.image.getContext('2d')
    c.font = '120px "Luckiest Guy", sans-serif'
    c.textAlign = 'center'
    c.fillText('MERGE', 256, 302)
    map.needsUpdate = true
  })
  const boardColors = [0xffffff, 0x84aaff, 0xffde85]
  const roadColors = [0xffffff, 0xaad4ff, 0xffc3b3]
  const arenas = new Map()
  const black = new T.Color(0x000000)
  const daylight = new T.Color()
  const nextRoad = new T.Color()
  let active

  function render(run, d, secure, time, reduced, lowDetail = false) {
    const { chip, traveled } = run
    const { theme, weight, next, palette } = arenaTransition(run)
    const ascii = theme?.startsWith('ascii')
    const current = (chip - 1) % skies.length
    const scroll = d + traveled
    a.position.z = scroll % 72 - 18
    b.position.z = a.position.z - 72
    key.position.z = d - distance(END, chip)
    surface.offset.y = floor.offset.y = (scroll % 12) / 12
    daylight.set(horizons[palette])
    active?.hide()
    a.visible = b.visible = pcb.visible = true
    scene.background = skies[palette]
    scene.fog.color.copy(daylight)
    pcb.material.color.setHex(boardColors[palette])
    road.material.map = surface
    road.material.color.setHex(secure ? 0x99ffdb : roadColors[current])
    if (next) road.material.color.lerp(nextRoad.setHex(roadColors[palette]), 1 - weight)
    // Keep the original road in the full-resolution foreground in both ASCII sets.
    road.layers.set(ascii ? 0 : 1)
    if (!theme) {
      active = undefined
      return renderer.render(scene, camera)
    }

    if (weight < 1) {
      camera.layers.set(1)
      renderer.render(scene, camera)
    }
    if (ascii) {
      scene.background = black
      scene.fog.color.copy(black)
    } else {
      if (!arenas.has(theme)) arenas.set(theme, makeArena(theme, world, camera, maxAniso))
      active = arenas.get(theme)
      a.visible = b.visible = pcb.visible = false
      active.show(scroll, time, reduced || lowDetail, weight)
      scene.background = active.sky
      scene.fog.color.set(active.horizon)
      road.material.map = active.road
      active.road.offset.y = surface.offset.y
      road.material.color.setHex(0xffffff)
      if (weight === 1) return renderer.render(scene, camera)
    }

    camera.layers.set(1)
    dissolve(scene, camera, theme, time, weight)
    scene.background = null
    scene.fog.color.lerp(daylight, 1 - weight)
    camera.layers.set(0)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = true
    camera.layers.enable(1)
  }

  render.arenaKinds = ARENA_KINDS
  render.prewarmArena = kind => {
    if (!arenas.has(kind)) arenas.set(kind, makeArena(kind, world, camera, maxAniso))
  }
  render.prewarmShaders = () => {
    for (const arena of arenas.values()) {
      arena.bank.visible = true
      arena.sheet.visible = true
    }
    dissolve.prewarm()
  }
  render.finishPrewarm = () => {
    for (const arena of arenas.values()) arena.hide()
  }
  render.dispose = () => dissolve.dispose()
  return render
}

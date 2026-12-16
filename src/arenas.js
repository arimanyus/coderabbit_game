import * as T from 'three'
import { mesh, texture } from './art.js'
import { random } from './game.js'

export const ARENA_KINDS = ['forge', 'frost', 'abyss', 'storm']

const palettes = {
  forge: {
    sky: ['#450628', '#ffab32', '#f22604'], road: ['#351729', '#160d20', '#ff9e20'],
    rocks: [0x2a0d22, 0x632035, 0xa83220], wind: [.08, -.48]
  },
  frost: {
    sky: ['#114b98', '#dcffff', '#467ede'], road: ['#99cbea', '#558abc', '#ecffff'],
    rocks: [0x569ff8, 0x75d7ff, 0xc8f5ff], wind: [.18, .28]
  },
  abyss: {
    sky: ['#0096af', '#00456b', '#030e29'], road: ['#174359', '#0b2542', '#3fffea'],
    rocks: [0xfa377e, 0xff754f, 0x6f50c9], wind: [-.04, -.19]
  },
  storm: {
    sky: ['#110d2f', '#9466ec', '#171334'], road: ['#231e44', '#12132c', '#cfa8ff'],
    rocks: [0x302261, 0x493491, 0x175089], wind: [-.45, 1.2]
  }
}

function sky(kind, [top, horizon, depths], rand) {
  const map = texture(512, c => {
    c.scale(.5, .5)
    const gradient = c.createLinearGradient(0, 0, 0, 512)
    gradient.addColorStop(0, top)
    gradient.addColorStop(.21, horizon)
    gradient.addColorStop(.8, depths)
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 512)
    if (kind === 'abyss') {
      const glow = c.createLinearGradient(0, 0, 0, 300)
      glow.addColorStop(0, '#93fff5aa')
      glow.addColorStop(1, '#4bdeff00')
      c.fillStyle = glow
      for (let i = 0; i < 45; i++) {
        const x = rand() * 1024
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x + rand() * 15, 0)
        c.lineTo(x - 35, 310)
        c.lineTo(x - 55, 310)
        c.fill()
      }
      return
    }
    if (kind === 'storm') {
      for (let i = 0; i < 88; i++) {
        c.fillStyle = i % 2 ? '#211848b0' : '#42276a99'
        c.beginPath()
        c.ellipse(rand() * 1024, rand() * 53, 26 + rand() * 70, 14 + rand() * 22, 0, 0, Math.PI * 2)
        c.fill()
      }
      // Layered translucent strokes avoid CPU-heavy canvas shadowBlur.
      for (const x of [140, 415, 582, 873]) {
        c.beginPath()
        let pos = x
        c.moveTo(x, 10)
        for (let y = 18; y < 138; y += 8) {
          pos += rand() * 28 - 14
          c.lineTo(pos, y)
          if (rand() < .24) {
            c.lineTo(pos + 26, y + 14)
            c.moveTo(pos, y)
          }
        }
        c.strokeStyle = '#b889ff44'
        c.lineWidth = 14
        c.stroke()
        c.strokeStyle = '#ae83ff'
        c.lineWidth = 5
        c.stroke()
        c.strokeStyle = '#fefaff'
        c.lineWidth = 1.5
        c.stroke()
      }
      return
    }
    if (kind === 'forge') {
      c.fillStyle = '#fff69a'
      c.beginPath()
      c.arc(512, 76, 64, 0, Math.PI * 2)
      c.fill()
    } else {
      c.fillStyle = '#81ffe856'
      for (let x = 0; x < 1024; x += 4) {
        c.fillRect(x, -10, 4, 54 + Math.sin(x * .044) * 14 + Math.sin(x * .075) * 5 + rand() * 8)
      }
    }
    // Two ridgelines in silhouette.
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = kind === 'forge' ? ['#c23721', '#6e1421'][layer] : ['#7bacdf', '#4270ae'][layer]
      c.beginPath()
      c.moveTo(0, 170)
      for (let x = 0; x <= 1050; x += 25) c.lineTo(x, 50 + rand() * 60 + 26 * layer)
      c.lineTo(1050, 170)
      c.fill()
    }
  }, 256)
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  return map
}

function runway(kind, [stone, seam, edge], rand) {
  return texture(256, c => {
    c.scale(.5, .5)
    c.fillStyle = seam
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = stone
    for (let y = 0; y < 512; y += 128) c.fillRect(24, y + 2, 464, 124)
    c.strokeStyle = edge
    c.lineWidth = 2
    c.globalAlpha = .25
    for (let i = 0; i < 32; i++) {
      const x = rand() * 512, y = rand() * 512
      c.beginPath()
      if (kind === 'abyss') {
        c.ellipse(x, y, 64, 14, rand() * .45, 0, Math.PI * 2)
      } else if (kind === 'storm') {
        c.moveTo(x, y)
        c.lineTo(x, y + rand() * 120)
      } else {
        c.moveTo(x, y)
        c.lineTo(x - 48, y + 30)
        c.lineTo(x - 32, y + 34)
        c.lineTo(x - 74, y + 64)
      }
      c.stroke()
    }
    c.globalAlpha = 1
    for (const x of [3, 493]) {
      c.fillStyle = edge
      c.fillRect(x, 0, 16, 512)
      c.fillStyle = '#ffffffbd'
      c.fillRect(x + 4, 0, 4, 512)
      c.fillStyle = seam
      for (let y = 0; y < 512; y += 64) c.fillRect(x, y, 16, 8)
    }
  })
}

// Repeat a 36-unit stretch of basalt, ice spires, coral or storm pylons.
function landscape(kind, colors, rand) {
  const ice = kind === 'frost', coral = kind === 'abyss'
  const shape = kind === 'storm' ? new T.BoxGeometry(2, 1, 2)
    : new T.CylinderGeometry(ice ? .02 : .8, 1, 1, 6)
  const bank = new T.InstancedMesh(shape, new T.MeshLambertMaterial(), 3 * 2 * 60)
  const item = new T.Object3D()
  const palette = colors.map(c => new T.Color(c))
  let i = 0
  for (const side of [-1, 1]) {
    for (let j = 0; j < 60; j++) {
      const x = 5.4 + rand() * 11
      const z = rand() * 36
      const h = 1.6 + rand() * (x > 8 ? 6 : 3.4)
      const radius = coral ? .25 + rand() * .56 : .52 + rand() * 1.45
      item.rotation.set(0, rand(), ice || coral ? side * (rand() - .5) * .64 : 0)
      item.scale.set(radius, h, radius)
      const color = palette[j % palette.length]
      const clearance = kind === 'storm' ? Math.SQRT2 * radius : radius
      for (const offset of [0, -36, -72]) {
        item.position.set(side * Math.max(x, 4.6 + clearance), h / 2 - 2.1, z + offset)
        item.updateMatrix()
        bank.setMatrixAt(i, item.matrix)
        bank.setColorAt(i++, color)
      }
    }
  }
  return bank
}

// Single dual-depth weather sheet halves fullscreen alpha overdraw on mobile GPUs.
function particles(kind, rand) {
  const map = texture(256, c => {
    c.scale(.5, .5)
    for (let i = 0; i < 180; i++) {
      const x = rand() * 512, y = rand() * 512
      const near = i % 3 === 0
      const r = (.7 + rand() * 1.8) * (near ? 1.2 : .8)
      c.globalAlpha = (.24 + rand() * .68) * (near ? 1 : .6)
      c.beginPath()
      if (kind === 'storm') {
        c.strokeStyle = '#a5bcff'
        c.lineWidth = near ? 1.8 : 1.1
        c.moveTo(x, y)
        c.lineTo(x - 3 * r, y + 8 * r)
        c.stroke()
      } else if (kind === 'abyss') {
        c.strokeStyle = '#7dffff'
        c.arc(x, y, r * r, 0, 2 * Math.PI)
        c.stroke()
        c.fillStyle = 'white'
        c.fillRect(x - r, y - r, r, r)
      } else if (kind === 'forge') {
        c.fillStyle = i % 2 ? '#ff7029' : '#ffde62'
        c.save()
        c.translate(x, y)
        c.rotate(.23)
        c.fillRect(0, 0, r, r * 3)
        c.restore()
      } else {
        c.fillStyle = 'white'
        c.arc(x, y, r, 0, 2 * Math.PI)
        c.fill()
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  return map
}

export function makeArena(kind, world, camera, maxAnisotropy = 2) {
  const rand = random(1704)
  const { sky: gradient, road: surface, rocks, wind } = palettes[kind]
  const skyMap = sky(kind, gradient, rand)
  const road = runway(kind, surface, rand)
  road.wrapT = T.RepeatWrapping
  road.repeat.y = 8
  road.anisotropy = Math.min(2, maxAnisotropy)
  const bank = landscape(kind, rocks, rand)
  bank.layers.set(1)
  bank.visible = false
  world.add(bank)
  const flakes = particles(kind, rand)
  const sheet = mesh(camera, new T.PlaneGeometry(), new T.MeshBasicMaterial({
    map: flakes, transparent: true, opacity: .82, depthTest: false, depthWrite: false, fog: false
  }), 0, 0, -1)
  sheet.renderOrder = 20
  sheet.visible = false
  const tanHalf = Math.tan(camera.fov * Math.PI / 360)
  function show(distance, time, reduced, opacity) {
    bank.visible = true
    bank.position.z = distance % 36 - 24
    skyMap.repeat.x = Math.min(1, camera.aspect / 2)
    skyMap.offset.x = .5 - skyMap.repeat.x / 2
    sheet.visible = !reduced
    if (!reduced) {
      const height = 2 * tanHalf
      sheet.material.opacity = .82 * opacity
      sheet.scale.set(height * camera.aspect, height, 1)
      flakes.repeat.set(1.35 * camera.aspect, 1.35)
      flakes.offset.set(-wind[0] * time, wind[1] * time)
    }
  }
  function hide() {
    bank.visible = false
    sheet.visible = false
  }
  return { sky: skyMap, horizon: gradient[1], road, show, hide, bank, sheet }
}

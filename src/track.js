import * as T from 'three'
import { mesh, texture } from './art.js'
import { distance, END, random } from './game.js'

// One scrolling print for the runway, independent of the formations on it.
function paintRoad(c, s) {
  const rand = random(431)
  c.fillStyle = '#374563'
  c.fillRect(0, 0, s, s)
  for (let i = 0; i < 22000; i++) {
    c.fillStyle = i % 2 ? '#242c481f' : '#90a1c320'
    c.fillRect(rand() * s, rand() * s, rand() * 2, 2 + rand() * 6)
  }
  for (const x of [0, 512]) {
    c.fillStyle = '#313e58'
    c.fillRect(x, 0, 2, s)
    c.fillStyle = '#4b5a75'
    c.fillRect(x, 0, 512, 2)
  }
  for (const sign of [-1, 1]) {
    c.save()
    if (sign < 0) { c.translate(s, 0); c.scale(-1, 1) }
    c.fillStyle = '#24344c'
    c.fillRect(0, 0, 80, s)
    c.fillStyle = '#c1dae4'
    c.fillRect(75, 0, 8, s)
    c.fillStyle = '#78c6d5'
    c.fillRect(14, 0, 6, s)
    for (let y = 0; y < s; y += 128) {
      c.fillStyle = '#142238'
      c.fillRect(28, y, 32, 118)
      c.fillStyle = '#50627a'
      for (let i = 0; i < 9; i++) c.fillRect(28, y + i * 13, 32, 6)
    }
    for (let y = 0; y < s; y += 512) {
      c.fillStyle = '#72809a'
      c.fillRect(284, y, 5, 152)
      c.fillStyle = '#26344f'
      c.fillRect(294, y, 5, 512)
      c.fillStyle = '#8191a9'
      for (let i = 0; i < 3; i++) {
        const top = y + i * 30 + 65
        c.beginPath()
        c.moveTo(104, top + 20)
        c.lineTo(154, top)
        c.lineTo(154, top + 14)
        c.lineTo(104, top + 34)
        c.fill()
      }
      c.fillStyle = '#ffd570'
      c.fillRect(503, y, 6, 62)
    }
    c.restore()
  }
}

function paintSky(c, s) {
  const sky = c.createLinearGradient(0, 0, 0, s * .45)
  sky.addColorStop(0, '#118dda')
  sky.addColorStop(.48, '#64d8ff')
  sky.addColorStop(1, '#fffbd0')
  c.fillStyle = sky
  c.fillRect(0, 0, s, s)
  const rand = random(821)
  for (let i = 0; i < 28; i++) {
    const x = rand() * s, y = (rand() * .28 + .045) * s
    const span = rand() * 150 + 50
    c.fillStyle = i % 3 ? '#faffffdd' : '#b2ebff'
    for (let j = 0; j < 7; j++) {
      const h = (.1 + rand() * .15) * span * Math.sin(j / 7 * Math.PI)
      c.beginPath()
      c.ellipse(x + span * j / 7, y - h, span * .16, h + 2, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.fillRect(x - .1 * span, y - 3, span * 1.2, 4)
  }
}

// Static geometry is batched by stretch: towers, rails, signs and reflections
// share one draw call, and wrap behind the camera instead of being rebuilt.
function stretch() {
  const rand = random(77)
  const parts = []
  const add = (color, x, y, z, w, h, d, tilt = 0) => parts.push({ color, x, y, z, w, h, d, tilt })
  const pale = 0xe5f3ff, blue = 0x2876af, dark = 0x213652, orange = 0xff5a18
  for (const side of [-1, 1]) {
    const edge = side * 4.33
    add(dark, edge, -.31, 0, .52, .95, 72)
    add(0x8cb5ce, edge, .19, 0, .38, .13, 72)
    add(pale, edge, .61, 0, .16, .13, 72)
    add(0x17d8dc, edge - side * .18, .07, 0, .1, .095, 72)
    for (let z = -36; z < 36; z += 3) {
      add(dark, edge, .41, z, .17, .54, .2)
      add(z % 6 ? orange : pale, edge - .11 * side, .27, z + 1.5, .16, .18, 2.99)
      if (z % 18 === 0) {
        add(dark, edge + side * .45, 2.1, z, .13, 4.6, .15)
        add(blue, edge + side * .45, 3.8, z, .22, 1.52, .21)
        add(dark, edge + side * .04, 4.61, z, 1.18, .14, .22, -side * .32)
        add(0xfff1c6, edge - side * .36, 4.68, z, .54, .13, .26, -side * .32)
      }
    }
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 10; i++) {
        const z = i * 7.2 - 34 + rand() * 2
        const x = side * (10 + row * 7 + rand() * 4)
        const height = 5 + rand() * (11 + row * 7)
        const top = height - 9
        const w = 2.7 + rand() * 2.9
        const glass = [0x407ab0, 0x539fba, 0x338aab, 0x5589bc][i % 4]
        add(glass, x, top - height / 2, z, w, height, 4)
        add(pale, x, top, z, w + .2, .42, 4.26)
        add(rand() > .6 ? orange : blue, x + .43, top + .47, z, w * .55, .6, 2.9)
        add(pale, x - side * w / 2, top - height / 2, z, .29, height, 3.88)
        add(0x28567b, x - side * w / 2, top - height / 2, z + 1.92, .32, height, .31)
        if (i % 3 === 0) {
          add(pale, x, top + 1, z, .12, 3.6, .12)
          add(orange, x, top + 2.8, z, .2, .45, .2)
        }
        for (let y = top - 1; y > -8; y -= 1.06) {
          add(i % 3 ? 0x29517b : 0x237d9e, x - .19 * side, y, z + 2, w - .62, .55, .062)
          add(glass, x - side * (w / 2 + .16), y, z, .06, .54, 3.8)
          if (rand() > .6) add(0xffdd98, x, y, z + 2.04, .56, .52, .08)
        }
      }
    }
    for (let j = 0; j < 180; j++) {
      add(j % 3 ? 0x3fd4dd : 0xc0f7f3, side * (5 + rand() * 28), -7.95, rand() * 72 - 36,
        rand() * 1.9 + .35, .02, .09 + rand() * .14)
    }
  }
  const block = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), parts.length)
  const transform = new T.Object3D()
  parts.forEach(({ color, x, y, z, w, h, d, tilt }, i) => {
    transform.position.set(x, y, z)
    transform.rotation.z = tilt
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    block.setMatrixAt(i, transform.matrix)
    block.setColorAt(i, new T.Color(color))
  })
  return block
}

export function makeTrack(scene) {
  scene.background = texture(1024, paintSky)
  scene.fog = new T.Fog(0xb9e5f6, 13, 67)
  const coast = stretch()
  const horizon = coast.clone()
  scene.add(coast, horizon)
  mesh(scene, new T.PlaneGeometry(180, 170), new T.MeshBasicMaterial({ color: 0x25b8cb }), 0, -8, -32).rotation.x = -Math.PI / 2
  const map = texture(1024, paintRoad)
  map.wrapT = T.RepeatWrapping
  map.repeat.y = 8
  map.anisotropy = 4
  mesh(scene, new T.PlaneGeometry(8.66, 96), new T.MeshBasicMaterial({ map }), 0, 0, -36).rotation.x = -Math.PI / 2
  const stripe = texture(512, (c, s) => {
    c.fillStyle = '#10df9a'
    c.fillRect(0, 0, s, s)
    c.fillStyle = '#142644'
    c.font = '900 108px sans-serif'
    c.textAlign = 'center'
    c.fillText('MERGE', 256, 295)
    for (const y of [0, 448]) for (let j = 0; j < 16; j++) c.fillRect(32 * j, y + j % 2 * 32, 32, 32)
  })
  const finish = mesh(scene, new T.PlaneGeometry(8.28, 5), new T.MeshBasicMaterial({ map: stripe }), 0, .02)
  finish.rotation.x = -Math.PI / 2
  return (d, home) => {
    map.offset.y = (d % 12) / 12
    coast.position.z = d % 72 - 18
    horizon.position.z = coast.position.z - 72
    finish.visible = !home
    finish.position.z = d - distance(END)
  }
}

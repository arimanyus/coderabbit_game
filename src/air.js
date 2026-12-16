import * as T from 'three'
import { box, flat, matte, mesh, shadow } from './art.js'
import { APPROACH, clamp, distance, helicopter, incomingDrop } from './game.js'
import { sprite } from './sprites.js'

const dark = matte(0x152044), red = matte(0xff314d), steel = matte(0x8aa0bc)
const gold = flat(0xffce37), white = matte(0xfff9dd)
const unit = n => clamp(n, 0, 1)

function chopper(scene) {
  const body = new T.Group()
  scene.add(body)
  mesh(body, box(2.42, 1.14, 1.2, .35), red)
  mesh(body, box(1.46, .78, 1.26, .26), dark, .57, .12)
  mesh(body, box(1.9, .31, 1.05, .14), dark, .05, -.52)
  mesh(body, box(1.9, .29, .33), red, -1.86, .18).rotation.z = -.2
  mesh(body, box(.42, 1.05, .19), red, -2.68, .62).rotation.z = .3
  mesh(body, box(.42, .19, .22), gold, -2.79, 1.04)
  for (const s of [-1, 1]) {
    mesh(body, box(.37, .15, .08), gold, .5 + s * .31, .14, .63).rotation.z = s * .32
    mesh(body, box(.13, .52, .13), steel, s * .56, -.72, .4).rotation.z = s * .32
    mesh(body, box(2.12, .1, .13), dark, 0, -.98, s * .48)
  }
  mesh(body, box(.38, .47, .1), dark, -.67, .03, .6)
  mesh(body, box(.38, .11, .13), gold, -.67, .03, .6)
  mesh(body, box(.17, .4, .17), steel, 0, .65)
  const rotor = mesh(body, box(4.6, .085, .17), dark, 0, .88)
  mesh(rotor, box(.17, .085, 4.6), dark)
  for (const s of [-1, 1]) mesh(rotor, box(.32, .09, .18), gold, s * 2.16)
  const tail = mesh(body, box(1.02, .09, .09), dark, -2.66, .64, .21)
  mesh(tail, box(.09, 1.02, .09), dark)
  const shade = shadow(scene, 2.8)
  return (run, t, width) => {
    const wave = helicopter(run)
    body.visible = shade.visible = !!wave
    if (!wave) return
    const age = run.tick - wave.tick
    const bank = unit(-age / APPROACH) ** 2 - unit((age - 10) / 54) ** 2
    const x = (wave.start + wave.side * bank * 10) * width
    const scale = Math.sqrt(width)
    body.position.set(x, 3.66 + .14 * Math.sin(t * 6) + Math.abs(bank), -12)
    body.scale.set(-wave.side * scale, scale, scale)
    body.rotation.set(.08, wave.side * .24, wave.side * bank * .28)
    rotor.rotation.y = t * 27
    tail.rotation.z = t * 32
    shade.position.set(x, .04, -12)
  }
}

export function airTraffic(scene) {
  const fly = chopper(scene)
  const crate = new T.Group()
  const chute = new T.Group()
  scene.add(crate)
  crate.add(chute)
  const color = flat(0xffffff)
  mesh(crate, box(1.36, 1.23, 1.15, .13), dark)
  mesh(crate, box(1.2, 1.08, 1.19, .08), color)
  const badges = { rush: sprite('carrot', .94, crate), backup: sprite('backup', .94, crate), heart: sprite('heart', .94, crate) }
  for (const badge of Object.values(badges)) badge.position.set(0, 0, .66)
  for (const side of [-1, 1]) {
    mesh(crate, box(.15, .12, 1.22), color, side * .45, .61)
    mesh(chute, box(.044, 1.63, .044), white, side * .9, 1.19).rotation.z = -side * .47
  }
  for (let i = 0; i < 8; i++) {
    const arc = new T.SphereGeometry(1.38, 5, 8, i * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2)
    mesh(chute, arc, i % 2 ? color : white, 0, 1.92).scale.y = .7
  }
  const landing = mesh(scene, new T.RingGeometry(.91, 1.04, 32), color)
  landing.rotation.x = -Math.PI / 2
  return (run, t, width) => {
    fly(run, t, width)
    const drop = incomingDrop(run)
    crate.visible = landing.visible = !!drop
    if (!drop) return
    const remaining = drop.tick - run.tick
    const z = distance(run.tick, run.chip) - distance(drop.tick, run.chip)
    const scale = Math.sqrt(width)
    color.color.setHex({ rush: 0xffce38, backup: 0x36dcff, heart: 0x5affb6 }[drop.kind])
    for (const key in badges) badges[key].visible = drop.kind === key
    crate.position.set(drop.x * width, .78 * scale + unit((remaining - 16) / 80) * 2.8, z)
    crate.scale.setScalar(scale)
    crate.rotation.z = Math.sin(t * 5) * .12
    chute.scale.setScalar(unit((remaining - 14) / 14))
    landing.position.set(crate.position.x, .07, z)
    landing.scale.setScalar(scale * (1 + .09 * Math.sin(t * 12)))
  }
}

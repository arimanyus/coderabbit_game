import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, boxPart, flat, matte, mergeColored, mesh, shadow, sprite } from './art.js'
import { APPROACH, clamp, distance, helicopter, incomingDrop } from './game.js'

const dark = matte(0x152044), white = matte(0xfff9dd)
const painted = new T.MeshLambertMaterial({ vertexColors: true })
const unit = n => clamp(n, 0, 1)

function chopper(scene) {
  const body = new T.Group()
  scene.add(body)
  const cDark = 0x152044, cRed = 0xff314d, cSteel = 0x8aa0bc, cGold = 0xffce37
  const hullParts = [
    boxPart(cRed, 0, 0, 0, 2.42, 1.14, 1.2),
    boxPart(cDark, .57, .12, 0, 1.46, .78, 1.26),
    boxPart(cDark, .05, -.52, 0, 1.9, .31, 1.05),
    boxPart(cRed, -1.86, .18, 0, 1.9, .29, .33, 0, -.2),
    boxPart(cRed, -2.68, .62, 0, .42, 1.05, .19, 0, .3),
    boxPart(cGold, -2.79, 1.04, 0, .42, .19, .22),
    boxPart(cDark, -.67, .03, .6, .38, .47, .1),
    boxPart(cGold, -.67, .03, .6, .38, .11, .13),
    boxPart(cSteel, 0, .65, 0, .17, .4, .17)
  ]
  for (const s of [-1, 1]) {
    hullParts.push(
      boxPart(cGold, .5 + s * .31, .14, .63, .37, .15, .08, 0, s * .32),
      boxPart(cSteel, s * .56, -.72, .4, .13, .52, .13, 0, s * .32),
      boxPart(cDark, 0, -.98, s * .48, 2.12, .1, .13)
    )
  }
  mesh(body, mergeColored(hullParts), painted)
  const rotor = mesh(body, mergeColored([
    boxPart(cDark, 0, 0, 0, 4.6, .085, .17),
    boxPart(cDark, 0, 0, 0, .17, .085, 4.6),
    boxPart(cGold, -2.16, 0, 0, .32, .09, .18),
    boxPart(cGold, 2.16, 0, 0, .32, .09, .18)
  ]), painted, 0, .88)
  const tail = mesh(body, mergeColored([
    boxPart(cDark, 0, 0, 0, 1.02, .09, .09),
    boxPart(cDark, 0, 0, 0, .09, 1.02, .09)
  ]), painted, -2.66, .64, .21)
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
  mesh(crate, box(1.36, 1.23, 1.15), dark)
  const accentParts = [
    new T.BoxGeometry(1.2, 1.08, 1.19),
    new T.BoxGeometry(.15, .12, 1.22).translate(-.45, .61, 0),
    new T.BoxGeometry(.15, .12, 1.22).translate(.45, .61, 0)
  ]
  mesh(crate, mergeGeometries(accentParts), color)
  for (const g of accentParts) g.dispose()
  const badges = { rush: sprite('carrot', .94, crate), backup: sprite('backup', .94, crate), heart: sprite('heart', .94, crate) }
  for (const badge of Object.values(badges)) badge.position.set(0, 0, .66)
  const whiteChute = [], colorChute = []
  for (const side of [-1, 1]) {
    whiteChute.push(new T.BoxGeometry(.044, 1.63, .044).rotateZ(-side * .47).translate(side * .9, 1.19, 0))
  }
  for (let i = 0; i < 8; i++) {
    const arc = new T.SphereGeometry(1.38, 4, 6, i * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2)
      .scale(1, .7, 1).translate(0, 1.92, 0)
    ;(i % 2 ? colorChute : whiteChute).push(arc)
  }
  mesh(chute, mergeGeometries(whiteChute), white)
  mesh(chute, mergeGeometries(colorChute), color)
  for (const g of whiteChute) g.dispose()
  for (const g of colorChute) g.dispose()
  const landing = mesh(scene, new T.RingGeometry(.91, 1.04, 24), color)
  landing.rotation.x = -Math.PI / 2
  const COLORS = { rush: 0xffce38, backup: 0x36dcff, heart: 0x5affb6 }
  return (run, t, width) => {
    fly(run, t, width)
    const drop = incomingDrop(run)
    crate.visible = landing.visible = !!drop
    if (!drop) return
    const remaining = drop.tick - run.tick
    const z = distance(run.tick, run.chip) - distance(drop.tick, run.chip)
    const scale = Math.sqrt(width)
    color.color.setHex(COLORS[drop.kind])
    for (const key in badges) badges[key].visible = drop.kind === key
    crate.position.set(drop.x * width, .78 * scale + unit((remaining - 16) / 80) * 2.8, z)
    crate.scale.setScalar(scale)
    crate.rotation.z = Math.sin(t * 5) * .12
    chute.scale.setScalar(unit((remaining - 14) / 14))
    landing.position.set(crate.position.x, .07, z)
    landing.scale.setScalar(scale * (1 + .09 * Math.sin(t * 12)))
  }
}

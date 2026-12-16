import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { bitmap, spriteImage } from './sprites.js'

function mapImage(canvas) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export const texture = (size, paint) => mapImage(bitmap(size, paint))

export function drawSprite(kind, frame) {
  const map = mapImage(spriteImage(kind, frame))
  map.magFilter = map.minFilter = T.NearestFilter
  map.generateMipmaps = false
  return map
}

export function sprite(kind, size, parent) {
  const image = new T.Sprite(new T.SpriteMaterial({ map: drawSprite(kind), alphaTest: .1, transparent: false }))
  image.scale.setScalar(size)
  image.position.y = size * .48
  parent.add(image)
  return image
}

export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geo, mat)
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
export const matte = color => new T.MeshStandardMaterial({ color, roughness: .8 })
export const flat = color => new T.MeshBasicMaterial({ color })
export const box = (w, h, d, r) => r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
const plane = new T.PlaneGeometry()
const blur = texture(128, (c, size) => {
  const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(.48, '#ffffff80')
  grad.addColorStop(1, '#fff0')
  c.fillStyle = grad
  c.fillRect(0, 0, size, size)
})
export function shadow(parent, width, opacity = .48) {
  const disc = mesh(parent, plane, new T.MeshBasicMaterial({
    map: blur, color: 0x281d36, opacity, transparent: true, depthWrite: false
  }), 0, .028, 0)
  disc.rotation.x = -Math.PI / 2
  disc.scale.set(width, width * .8, 1)
  return disc
}

const white = matte(0xfff5dc)
const pink = matte(0xff946f)
const black = matte(0x0a2043)
const sphere = new T.SphereGeometry(1, 32, 22)
const ball = (root, mat, x, y, z, w, h, d) => {
  const m = mesh(root, sphere, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}

// Soft silhouette at grazing angles, like the nap on a stuffed toy.
white.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
    outgoingLight += vec3(.32,.24,.16) * rim;
    #include <opaque_fragment>`)
}

export function rabbit() {
  const root = new T.Group()
  const scarf = matte(0xff5108)
  const trim = matte(0xffbd45)
  const body = ball(root, black, 0, .63, 0, .51, .57, .47)
  ball(root, scarf, 0, .69, -.04, .54, .37, .489)
  const head = new T.Group()
  root.add(head)
  head.position.set(0, 1.36, .04)
  ball(head, white, 0, 0, 0, .665, .586, .595)
  ball(root, white, 0, .48, -.49, .235, .22, .23)
  ball(head, black, 0, .04, 0, .693, .2, .62)
  ball(head, trim, 0, .04, 0, .698, .043, .628)
  mesh(head, box(.27, .22, .08, .03), scarf, 0, .04, -.615)
  const feet = [], ears = []
  for (const s of [-1, 1]) {
    const ear = new T.Group()
    head.add(ear)
    ear.position.set(s * .24, .33, -.04)
    ball(ear, white, 0, .46, 0, .186, .61, .147)
    ball(ear, pink, 0, .48, .06, .117, .493, .098)
    ears.push(ear)
    feet.push(ball(root, scarf, s * .308, .179, .12, .224, .183, .323))
    ball(head, scarf, s * .65, .05, .01, .107, .245, .247)
    ball(head, trim, s * .725, .05, .01, .061, .143, .152)
    ball(root, white, s * .474, .684, .113, .156, .287, .172).rotation.z = s * .36
  }
  ball(root, scarf, 0, .974, .006, .552, .176, .533).rotation.z = .1
  ball(root, scarf, 0, .917, .019, .549, .116, .528).rotation.z = -.1
  const knot = ball(root, scarf, -.439, .92, -.23, .18, .174, .171)
  const ribbon = new T.PlaneGeometry(1, 1, 22, 1)
  ribbon.addGroup(0, 18 * 6, 0)
  ribbon.addGroup(18 * 6, 2 * 6, 1)
  ribbon.addGroup(20 * 6, 2 * 6, 0)
  scarf.side = trim.side = T.DoubleSide
  const end = mesh(root, ribbon, [scarf, trim])
  end.frustumCulled = false
  function animate(t, phase, steer) {
    const swing = Math.sin(t * 5)
    body.scale.y = .565 + .017 * swing
    head.rotation.set(.12, -steer * .27, 0)
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1
      ears[i].rotation.z = -s * (.23 + .05 * swing + .12 * phase)
      ears[i].rotation.x = .19 - .1 * phase + .065 * Math.sin(t * 6 + i)
      feet[i].position.z = .12 + phase * (i ? -.32 : .11)
      feet[i].rotation.x = phase * (i ? .76 : -.55)
    }
    knot.position.x = .439
    const pos = ribbon.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = (i % 23) / 22
      const edge = i < 23 ? -1 : 1
      const wave = Math.sin(u * 6 - t * 6)
      pos.setXYZ(i, .42 + u * (.9 - steer * .56) + wave * u * .09,
        .94 + u * (.18 + .19 * wave) + edge * (.105 + .069 * u),
        -.25 - u * 1.27 + edge * .062)
    }
    pos.needsUpdate = true
    ribbon.computeVertexNormals()
  }
  return { root, scarf, trim, animate }
}

// The shell expands from a pixel-thin slab and its legs unfold in pairs.
export function beetle() {
  const root = new T.Group()
  const shell = matte(0x4d4083), gold = matte(0xffa425), dark = matte(0x211b38)
  const light = flat(0xffdf60)
  const legs = []
  mesh(root, box(1.52, .4, 1.38), dark, 0, .51)
  mesh(root, box(1.24, .36, 1.84), dark, 0, .51)
  mesh(root, box(.86, .32, 2.18), dark, 0, .51)
  mesh(root, box(1.22, .53, .65), dark, 0, .54, -.94)
  mesh(root, box(.72, .29, 1.23), dark, 0, .856, .04)
  for (const s of [-1, 1]) {
    // Two stepped wing cases with a gap down the spine and lit antenna tips.
    mesh(root, box(.78, .31, 1.28), gold, s * .43, .68)
    mesh(root, box(.61, .32, 1.64), gold, s * .35, .7, .07)
    mesh(root, box(.4, .23, 1.91), gold, s * .24, .68, .08)
    mesh(root, box(.63, .21, 1.1), shell, s * .36, .88)
    mesh(root, box(.43, .2, 1.48), shell, s * .26, .95, .01)
    mesh(root, box(.23, .06, .24), light, s * .49, 1, .35)
    mesh(root, box(.2, .06, .18), gold, s * .54, 1, -.24)
    mesh(root, box(.1, .13, .75), dark, s * .67, .84, -1.43).rotation.y = -s * .72
    mesh(root, box(.22, .22, .22), light, s * .91, .9, -1.7)
    for (let i = 0; i < 3; i++) {
      const leg = new T.Group()
      leg.position.set(.68 * s, .52, (i - 1) * .61)
      root.add(leg)
      mesh(leg, box(.57, .16, .21), dark, .26 * s)
      mesh(leg, box(.18, .56, .21), shell, .51 * s, -.21)
      mesh(leg, box(.21, .14, .24), gold, .51 * s, -.43)
      legs.push(leg)
    }
  }
  function animate(t, expand, width) {
    root.scale.set((.45 + .55 * expand) * width, expand, .45 + .55 * expand)
    legs.forEach((leg, i) => {
      leg.scale.x = expand
      leg.rotation.x = .45 * Math.sin(t * 22 + i * Math.PI)
    })
  }
  return { root, animate }
}

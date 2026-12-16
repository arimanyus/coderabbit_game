import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bitmap, spriteImage } from './sprites.js'

function mapImage(canvas) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export const texture = (size, paint, height = size) => mapImage(bitmap(size, paint, height))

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
export const matte = color => new T.MeshLambertMaterial({ color })
export const flat = color => new T.MeshBasicMaterial({ color })
export const box = (w, h, d) => new T.BoxGeometry(w, h, d)

const rgb = new T.Color()
export function mergeColored(parts) {
  const geos = [], colors = []
  for (const { geo, color } of parts) {
    rgb.setHex(color)
    const count = geo.attributes.position.count
    for (let i = 0; i < count; i++) colors.push(rgb.r, rgb.g, rgb.b)
    geos.push(geo)
  }
  const merged = mergeGeometries(geos)
  for (const geo of geos) geo.dispose()
  merged.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return merged
}

export function boxPart(color, x, y, z, w, h, d, ry = 0, rz = 0) {
  const geo = new T.BoxGeometry(w, h, d)
  if (ry) geo.rotateY(ry)
  if (rz) geo.rotateZ(rz)
  geo.translate(x, y, z)
  return { geo, color }
}

const plane = new T.PlaneGeometry()
const blur = texture(64, (c, size) => {
  const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(.48, '#ffffff80')
  grad.addColorStop(1, '#fff0')
  c.fillStyle = grad
  c.fillRect(0, 0, size, size)
})
blur.generateMipmaps = false
blur.minFilter = T.LinearFilter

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
const sphere = new T.SphereGeometry(1, 14, 10)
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
  mesh(head, box(.27, .22, .08), scarf, 0, .04, -.615)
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
  const knot = ball(root, scarf, .439, .92, -.23, .18, .174, .171)
  const ribbon = new T.PlaneGeometry(1, 1, 14, 1)
  ribbon.addGroup(0, 11 * 6, 0)
  ribbon.addGroup(11 * 6, 2 * 6, 1)
  ribbon.addGroup(13 * 6, 1 * 6, 0)
  // Pre-orient ribbon normals upward once so animation never recomputes normals on CPU.
  const norm = ribbon.attributes.normal
  for (let i = 0; i < norm.count; i++) norm.setXYZ(i, .2, .92, .34)
  norm.needsUpdate = true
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
      const u = (i % 15) / 14
      const edge = i < 15 ? -1 : 1
      const wave = Math.sin(u * 6 - t * 6)
      pos.setXYZ(i, .42 + u * (.9 - steer * .56) + wave * u * .09,
        .94 + u * (.18 + .19 * wave) + edge * (.105 + .069 * u),
        -.25 - u * 1.27 + edge * .062)
    }
    pos.needsUpdate = true
  }
  return { root, scarf, trim, animate }
}

// The shell expands from a pixel-thin slab and its legs unfold in pairs.
export function beetle() {
  const root = new T.Group()
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  const shell = 0x4d4083, gold = 0xffa425, dark = 0x211b38, light = 0xffdf60
  const bodyParts = [
    boxPart(dark, 0, .51, 0, 1.52, .4, 1.38),
    boxPart(dark, 0, .51, 0, 1.24, .36, 1.84),
    boxPart(dark, 0, .51, 0, .86, .32, 2.18),
    boxPart(dark, 0, .54, -.94, 1.22, .53, .65),
    boxPart(dark, 0, .856, .04, .72, .29, 1.23)
  ]
  for (const s of [-1, 1]) {
    bodyParts.push(
      boxPart(gold, s * .43, .68, 0, .78, .31, 1.28),
      boxPart(gold, s * .35, .7, .07, .61, .32, 1.64),
      boxPart(gold, s * .24, .68, .08, .4, .23, 1.91),
      boxPart(shell, s * .36, .88, 0, .63, .21, 1.1),
      boxPart(shell, s * .26, .95, .01, .43, .2, 1.48),
      boxPart(light, s * .49, 1, .35, .23, .06, .24),
      boxPart(gold, s * .54, 1, -.24, .2, .06, .18),
      boxPart(dark, s * .67, .84, -1.43, .1, .13, .75, -s * .72),
      boxPart(light, s * .91, .9, -1.7, .22, .22, .22)
    )
  }
  mesh(root, mergeColored(bodyParts), mat)
  const legs = []
  for (const s of [-1, 1]) {
    const legGeo = mergeColored([
      boxPart(dark, .26 * s, 0, 0, .57, .16, .21),
      boxPart(shell, .51 * s, -.21, 0, .18, .56, .21),
      boxPart(gold, .51 * s, -.43, 0, .21, .14, .24)
    ])
    for (let i = 0; i < 3; i++) {
      legs.push(mesh(root, legGeo, mat, .68 * s, .52, (i - 1) * .61))
    }
  }
  function animate(t, expand, width) {
    root.scale.set((.45 + .55 * expand) * width, expand, .45 + .55 * expand)
    for (let i = 0; i < legs.length; i++) {
      legs[i].scale.x = expand
      legs[i].rotation.x = .45 * Math.sin(t * 22 + i * Math.PI)
    }
  }
  return { root, animate }
}

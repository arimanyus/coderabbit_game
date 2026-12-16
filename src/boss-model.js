import * as T from 'three'
import { armPose, designs, palette } from './bosses.js'

// A run of like pixels becomes a single extruded block.
const cube = new T.BoxGeometry()
const paint = new T.MeshLambertMaterial({ fog: false })
function blocks(rows, depth, mirror = false) {
  const parts = []
  const transform = new T.Object3D()
  rows.forEach((line, y) => {
    const row = mirror ? line + [...line].reverse().join('') : line
    for (let x = 0; x < row.length;) {
      const key = row[x]
      let end = x + 1
      while (row[end] === key) end++
      if (key !== '.') {
        const z = key === '#' ? 0 : key === 'k' ? .3 : 'yhwr'.includes(key) ? 1.2 : .86
        transform.position.set((x + end - row.length) / 2, (rows.length - 1) / 2 - y, z / 2)
        transform.scale.set(end - x, 1, depth + z)
        transform.updateMatrix()
        parts.push({ matrix: transform.matrix.clone(), color: new T.Color(palette[key]) })
      }
      x = end
    }
  })
  const shape = new T.InstancedMesh(cube, paint, parts.length)
  parts.forEach(({ matrix, color }, i) => {
    shape.setMatrixAt(i, matrix)
    shape.setColorAt(i, color)
  })
  return shape
}

export function createBoss(name) {
  const [face, arm] = designs[name]
  const slime = name === 'Fork Bomb'
  const root = new T.Group()
  const body = blocks(face, 5, true)
  const left = blocks(arm, 3, slime)
  const right = left.clone()
  right.scale.x = -1
  root.add(body, left, right)
  const fans = []
  if (name === 'Rotor Rex') {
    for (const side of [-1, 1]) {
      const fan = blocks(['........##', '#hhhhhhhyy', '##########'], 2, true)
      fan.position.set(side * 13, 8, 0)
      fans.push(fan)
      root.add(fan)
    }
  }
  function pose(t, impact = 0) {
    for (const fan of fans) fan.rotation.y = t * 21
    root.rotation.y = Math.sin(t * 2.6) * .17
    body.rotation.z = Math.sin(t * 2) * .055 - impact * .18
    body.position.y = Math.sin(t * 3) * .74 + impact * 2.3
    for (const side of [-1, 1]) {
      const part = side < 0 ? left : right
      const { x, y, angle, tilt } = armPose(name, side, t)
      part.position.set(x, y, name === 'Glitchwing' ? -2 : slime ? 3 : 4)
      part.rotation.z = angle
      part.rotation.y = tilt ?? -side * .16
      if (slime) part.scale.setScalar(.48)
    }
  }
  return { root, pose }
}

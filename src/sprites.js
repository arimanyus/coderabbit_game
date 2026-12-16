import * as T from 'three'
import { shadow, texture } from './art.js'

const ink = '#161329'
const colors = {
  '#': ink, '1': '#333358', '2': '#595989', '3': '#8b97d2', w: '#fffbe2',
  r: '#fa3540', d: '#b30c36', p: '#ff9070', o: '#ff872b', y: '#ffe574',
  b: '#228cc5', c: '#75f7ff', g: '#21c58e'
}
const bug = [
  '..##........##..',
  '...##......##...',
  '....########....',
  '...#33222211#...',
  '..#3ww3222111#..',
  '..#2322211111#..',
  '..#11######11#..',
  '..############..',
  '..##ww####ww##..',
  '..##yr####ry##..',
  '..############..',
  '...#11####11#...',
  '....########....'
]
const crab = [
  '.....##########.....',
  '...##ppprrrrrrd##...',
  '..#pwwrrrrrrrrrdd#..',
  '.#pwwrrr####rrrrdd#.',
  '.#prrrr#yyyy#rrrdd#.',
  '#prrrrr#y##y#rrrrdd#',
  '#rrrrrr#y##y#rrrrdd#',
  '#rrrrr########rrrdd#',
  '#rrrrr#yyyyyy#rrddd#',
  '#rrrrr#yy##yy#rdddd#',
  '.#drrr#yy##yy#dddd#.',
  '.#dddd#oooooo#dddd#.',
  '..################..',
  '..###ww######ww###..',
  '...###yy####yy###...',
  '....############....'
]
const lock = [
  '.....######.....',
  '...##wwyyyy##...',
  '..#wwy####yyo#..',
  '..#wy#....#yo#..',
  '..#wy#....#yo#..',
  '.##############.',
  '#wwyyyyyyyyyyyo#',
  '#wyyyyy##yyyyyo#',
  '#yyyyy####yyyyo#',
  '#yyyyy####yyyyo#',
  '#oyyyyy##yyyyoo#',
  '#oyyyyy##yyyyoo#',
  '#oooooooooooooo#',
  '.##############.'
]

function stamp(c, pattern, x, y, palette = colors) {
  pattern.forEach((line, j) => [...line].forEach((key, i) => {
    if (key === '.') return
    c.fillStyle = palette[key]
    c.fillRect(x + i, y + j, 1, 1)
  }))
}

export function drawSprite(kind, frame) {
  if (kind === 'lock') return texture(16, c => stamp(c, lock, 0, 1 + frame), true)
  const red = kind === 'critical'
  return texture(red ? 24 : 16, c => {
    const y = red ? 5 : 1
    for (let s = 0; s < 2; s++) {
      c.save()
      if (s) { c.translate(red ? 24 : 16, 0); c.scale(-1, 1) }
      for (let i = 0; i < 3; i++) {
        const at = y + (red ? 8 : 5) + i * 3
        const d = (i + frame) % 2
        c.fillStyle = ink
        c.fillRect(d, at, red ? 7 : 4, 2)
        c.fillRect(d, at + 1, 2, 2)
      }
      if (red) stamp(c, ['.##..##', '#rp##pr', '#rr#rrr', '#drrrdd', '.#ddd##', '..###..'], 0, frame)
      c.restore()
    }
    const palette = red ? colors : {
      ...colors, '1': '#b01a4c', '2': '#f3405b', '3': '#ff956c',
      ...(kind === 'flaky' && { '1': '#7041ac', '2': '#a463ff', '3': '#eeadff' })
    }
    stamp(c, red ? crab : bug, red ? 2 : 0, y + frame, palette)
  }, true)
}

const maps = {}
export function sprite(kind, size, parent) {
  maps[kind] ??= [drawSprite(kind, 0), drawSprite(kind, 1)]
  const image = new T.Sprite(new T.SpriteMaterial({ map: maps[kind][0], alphaTest: .1, transparent: false }))
  image.scale.setScalar(size)
  image.position.y = size * .48
  parent.add(image)
  return image
}

export function boss() {
  const root = new T.Group()
  const body = sprite('critical', 4.9, root)
  shadow(root, 6)
  const plates = []
  const armor = texture(16, c => stamp(c, [
    '....########....',
    '..##pppppppr##..',
    '.#prrrrrrrrrrd#.',
    '#prrrrrrrrrrrrd#',
    '#rrrrrrrrrrrrdd#',
    '#rrrrrrrrrrdddd#',
    '.#dddddddddddd#.',
    '...##########...'
  ], 0, 4), true)
  for (let i = 0; i < 3; i++) {
    const plate = new T.Group()
    const panel = new T.Sprite(new T.SpriteMaterial({ map: armor, transparent: false, alphaTest: .1 }))
    panel.scale.setScalar(1.64)
    plate.add(panel)
    sprite('lock', .8, plate).position.set(0, 0, .1)
    root.add(plate)
    plates.push(plate)
  }
  return { root, animate(t, hits, age) {
    plates.forEach((plate, i) => {
      const peel = i === hits - 1 ? Math.min(age * 2, 1) : 0
      plate.visible = i >= hits || (i === hits - 1 && peel < 1)
      const side = [1, -1, 0][i]
      plate.position.set(side * (1.5 + peel * 2), 3.6 - hits * .31 + peel * (side ? -2 : 2), .42)
      plate.scale.setScalar(1 - peel)
    })
    body.material.map = maps.critical[Math.floor(t * 6) % 2]
    body.scale.setScalar(4.9 - hits * .5)
    body.position.y = body.scale.x * .48
  } }
}

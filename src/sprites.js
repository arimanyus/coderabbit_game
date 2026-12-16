import { carrot } from './bosses.js'

const ink = '#161329'
const colors = {
  '#': ink, '1': '#333358', '2': '#595989', '3': '#8b97d2', w: '#fffbe2',
  r: '#fa3540', d: '#b30c36', p: '#ff9070', o: '#ff872b', y: '#ffe574',
  b: '#228cc5', c: '#75f7ff', g: '#6dd900', m: '#00855a', f: '#caff54',
  h: '#ffff82', a: '#5921a7', v: '#ad72ff', l: '#ebc3ff'
}
const ghost = [
  '.....######.....',
  '...##lllvvv##...',
  '..#llvvvvaaaa#..',
  '..#vvvaaaaaaa#..',
  '.#vv########aa#.',
  '.#va#ww##ww#aa#.',
  '.#va#cc##cc#aa#.',
  '.#va########aa#.',
  '#vvvaaa##aaaaaa#',
  '#vvaaa####aaaaa#',
  '.#va#aaaaaa#aa#.',
  '.#a#.#aa#aa#.#..',
  '..#...##.##.....'
]
const shield = [
  '.##..........##.',
  '.#c##......##c#.',
  '.#bc########cb#.',
  '.#bccwwwwwwccb#.',
  '#bcbbbbbbbbbbcb#',
  '#bb##########bb#',
  '#1#rrryyyyrrr#1#',
  '#1############1#',
  '#wccccccccccccw#',
  '#cbbccbbbbccbbc#',
  '#cb11ccbbcc11bc#',
  '.#bb11cccc11bb#.',
  '..#bb11cc11bb#..',
  '...##bb11bb##...',
  '.....######.....'
]
const wasp = [
  '...##..##...',
  '...#y##y#...',
  '..#hyyyyy#..',
  '.#oy####yo#.',
  '.#o#r##r#o#.',
  '..########..',
  '...#yyyy#...',
  '...######...',
  '....#oo#....',
  '.....##.....'
]
const leech = [
  '..##........##..',
  '..#f#......#f#..',
  '...#g######g#...',
  '..#ffgggggggm#..',
  '.#ffggggggggmm#.',
  '.#gg########mm#.',
  '.#m##wh##wh##m#.',
  '.#mm#rr##rr#mm#.',
  '..#mm######mm#..',
  '...##ww##ww##...',
  '....#w#..#w#....',
  '....##....##....'
]
const splitter = [
  '......####......',
  '.....#hyyw#.....',
  '....#hy#yyo#....',
  '...#hy#yyooo#...',
  '..#yyo##ooooo#..',
  '.#yoooo#ooorrd#.',
  '#ooo#######rrrd#',
  '#r##www#www##rd#',
  '.#r##r###r##rd#.',
  '..#rd##d###dd#..',
  '...#dd##dddd#...',
  '....#d#dddd#....',
  '.....##dd##.....',
  '......####......'
]
const diver = [
  '......####......',
  '#....#pppr#....#',
  '##..#ppprrr#..##',
  '#l##rrrrrrrr##l#',
  '#vl##########lv#',
  '.#va#wwyyww#av#.',
  '..#a##oooo##a#..',
  '...#rr####rr#...',
  '....#rrddrr#....',
  '.....#rddr#.....',
  '......#dd#......',
  '.......##.......'
]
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

export function stamp(c, pattern, x, y, palette = colors) {
  pattern.forEach((line, j) => [...line].forEach((key, i) => {
    if (key === '.') return
    c.fillStyle = palette[key]
    c.fillRect(x + i, y + j, 1, 1)
  }))
}

export function bitmap(size, paint, height = size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = height
  paint(canvas.getContext('2d'), size)
  return canvas
}

export function spriteImage(kind, frame = 0) {
  if (kind === 'lock') return bitmap(16, c => stamp(c, lock, 0, 1 + frame))
  if (kind === 'carrot') return bitmap(16, c => stamp(c, carrot, 0, 0))
  if (kind === 'heart') return bitmap(12, c => stamp(c, [
    '.###....###.', '#wpp#..#prr#', '#pprr##rrrr#', '#prrrrrrrrr#', '#rrrrrrrrrd#',
    '.#rrrrrrrd#.', '..#rrrrrd#..', '...#rrrd#...', '....#rd#....', '.....##.....'
  ], 0, 1))
  if (kind === 'backup') return bitmap(12, c => stamp(c, [
    '..##....##..', '.#ww#..#ww#.', '.#ww#..#ww#.', '..#w#..#w#..', '..########..',
    '.#wwwwwwww#.', '#wwwwwwwwww#', '#ww##ww##ww#', '#ww##ww##ww#', '.#wwwwwwww#.', '..########..'
  ], 0, 0))
  if (kind === 'leech') return bitmap(16, c => stamp(c, leech, 0, 1 + frame * 2))
  if (kind === 'splitter') return bitmap(16, c => stamp(c, splitter, 0, frame))
  if (kind === 'bit') return bitmap(8, c => stamp(c, ['..####..', '.#hyyw#.', '#yo##oo#', '#o#ww#o#', '.#rrrr#.', '..#dd#..', '...##...'], 0, frame))
  if (kind === 'diver') return bitmap(16, c => {
    stamp(c, ['...#c#....#c#...', '...#w#....#w#...'], 0, frame)
    stamp(c, diver, 0, 2 + frame)
  })
  if (kind === 'flaky') return bitmap(16, c => stamp(c, ghost, 0, 1 + frame))
  if (kind === 'bulwark') return bitmap(16, c => stamp(c, shield, 0, frame))
  if (kind === 'wasp') return bitmap(16, c => {
    for (const x of [0, 10]) {
      stamp(c, ['.####.', '#wwcc#', '#ccc1#', '.#11#.', '..##..'], x, frame ? 5 : 0)
    }
    stamp(c, wasp, 2, 3 + frame)
  })
  if (kind === 'decoy') return bitmap(16, c => {
    for (let i = 2; i < 12; i++) {
      c.fillStyle = '#ff334d'
      c.fillRect(i, i, 3, 3)
      c.fillRect(13 - i, i, 3, 3)
    }
  })
  const red = kind === 'critical'
  return bitmap(red ? 24 : 16, c => {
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
      ...colors, '1': '#b01a4c', '2': '#f3405b', '3': '#ff956c'
    }
    stamp(c, red ? crab : bug, red ? 2 : 0, y + frame, palette)
  })
}

export function paintGate(c, option, selected) {
  const add = option[0] === '+'
  const accent = add ? '#62f5ff' : '#ffe173'
  const color = add ? '#006fcd' : '#ef4c0c'
  c.save()
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.scale(c.canvas.width / 512, c.canvas.height / 256)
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
  c.fillText(option, 279, 142, 248)
  if (selected) {
    c.beginPath()
    c.moveTo(420, 70)
    c.lineTo(444, 96)
    c.lineTo(468, 70)
    c.strokeStyle = '#fff'
    c.lineWidth = 12
    c.stroke()
  }
  c.restore()
  return accent
}

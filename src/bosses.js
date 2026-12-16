import * as T from 'three'

// Half-patterns are reflected around the center seam. A row of like pixels
// becomes a single extruded block, so even the crown needs only one draw call.
const palette = {
  '#': 0x100d28, k: 0x221b46, a: 0x43238b, b: 0x7441dc, v: 0xab70ff, l: 0xe3c3ff,
  w: 0xfff5ce, s: 0xa2c5ee, t: 0x426096, r: 0xff253f, d: 0x981544, p: 0xff8179,
  o: 0xff7014, y: 0xffc126, h: 0xfff483, g: 0x6dd900, m: 0x00855a, f: 0xcaff54,
  j: 0x066a9a, u: 0x03ced5, c: 0x7cffff, i: 0xff3ca2, n: 0x9c206a, e: 0xffabd5
}

const king = [
  '.............##',
  '............#hy',
  '.....##....#hyy',
  '.....#h#..#hyyo',
  '.....#hy##hyoor',
  '.....#ohyyyoorr',
  '.....#ohyyyoorr',
  '......#oooyyooo',
  '......#hhhhhhhh',
  '...#..#########',
  '..#w##abvvvllll',
  '.#ws#bbvvbbbbbb',
  '.#ws#vbbbaaaabb',
  '.#ws#bbaaaakkka',
  '.#wws#aa#######',
  '..#wws##rrrr###',
  '...#sst#oyyrr##',
  '..#baak##hhyoor',
  '..#vbaa###yyyrr',
  '..#vbba########',
  '...#abvvvbsttt#',
  '....#aaabvvswww',
  '....##kk#awswss',
  '.....#aa#sw#s##',
  '......#a#ww####',
  '.......##s#ws#w',
  '........##sswss',
  '..........#####'
]

const fist = [
  '...###..##..',
  '..#lvb##vb#.',
  '.#vbba#bba#.',
  '#vb#aa#aa##.',
  '#ba#######..',
  '#aabbbavvv#.',
  '.#abb#vbba#.',
  '.#kaaaaba#..',
  '..#######...',
  '..#yhhyy#...',
  '..#ooooo#...',
  '...#####....'
]

const jaw = [
  '....##...##.',
  '.....#r##r#.',
  '....##pppr##',
  '...#pprrrrrr',
  '..#pprrrddrr',
  '.#pprrd#####',
  '.#rrrd#yyy##',
  '#prrrd#whhy#',
  '#rrrrd##whyy',
  '#rrrddd#####',
  '.#dddrrrdrrr',
  '.#dr########',
  '..##ww#ww#ww',
  '.#rd#w##w##w',
  '.#rd########',
  '..#r##w##w##',
  '...##ww#ww#w',
  '.....#######',
  '......#ddddd',
  '.......#####'
]

const pincer = [
  '....###.....',
  '..##pp#.....',
  '.#pprr#..##.',
  '.#prrd#.#or#',
  '#pprrd##orr#',
  '#prrrd#orrd#',
  '#prrrrdrrrd#',
  '.#rrrrrrrd#.',
  '..#drrrdd#..',
  '...######...',
  '...#yoyo#...',
  '....#dd#....'
]

const moth = [
  '##..........',
  '#c##........',
  '.#uc#.......',
  '..#ju#...###',
  '...#ju###juc',
  '....##ujuccc',
  '....#juujjjj',
  '....#juj####',
  '....#jj#wwhh',
  '....#kj#whor',
  '....#kj#whor',
  '.....#j#wyrr',
  '.....#kj####',
  '......#kjjuu',
  '.......#t###',
  '........#cuc',
  '.........#jj',
  '..........##'
]

const wing = [
  '###...........',
  '#cc###........',
  '#cuucc###.....',
  '#cujuuucc##...',
  '#ujjjjjuuuc##.',
  '.#j##jjjjjuuc#',
  '.#j#yh##jjjuu#',
  '..#j#hyo#kjju#',
  '...#j###ajju#.',
  '...##ujjjju#..',
  '..#ucuuuju#...',
  '.#cujjjuu#....',
  '.#ujjjuc#.....',
  '..#uuc##......',
  '...###........'
]

const kraken = [
  '.......#####',
  '.....##eeeei',
  '....#eeeiiii',
  '...#eewwiiii',
  '..#eiwwiiii#',
  '..#eiiiiii#h',
  '..#eiiiinnn#',
  '..#ii######n',
  '.#ni#ccc####',
  '.#ni#wwwucc#',
  '.#nn#tttuuu#',
  '..#nn######n',
  '...#nnniinnn',
  '..#iinn##nn#',
  '.#ii#ni##ni#',
  '.#en#ii##ii#',
  '..##.##..##.'
]
const tentacle = [
  '...####.....',
  '..#eeii#....',
  '.#ei#nn#....',
  '#ei#.##.....',
  '#ei#........',
  '#in#........',
  '#in#.......#',
  '#in#......#e',
  '.#in####.#ei',
  '.#iiieee#ein',
  '..#niiiiiin#',
  '...#nnnnnn#.',
  '....######..'
]
const rotor = [
  '.......#####',
  '......#yyooo',
  '....###ooorr',
  '...#hyyyyyyo',
  '..#hyyoooooo',
  '.#yoo#######',
  '.#oo#kkk####',
  '.#or#rrr#kkk',
  '.#or#hyyrrr#',
  '.#rr#ooyyy#k',
  '..#rr#####kt',
  '..#s#rrr##kt',
  '...#t####tt#',
  '....#ktst#t#',
  '.....##kk#k#',
  '.......#####'
]
const turbine = [
  '....##....',
  '..######..',
  '.#sstttt#.',
  '#st####kt#',
  '#t#cyyy#k#',
  '#k#ywww#k#',
  '#k#cyyy#k#',
  '#kt####tt#',
  '.#ktssst#.',
  '..######..'
]
const slime = [
  '....##......',
  '...#ff#..###',
  '....####ffgg',
  '.....#ffgggg',
  '....#fwwgggg',
  '...#fgwggggg',
  '..#fgggggggg',
  '..#gg#####gg',
  '..#gm#krr##g',
  '.#fgm#khyr##',
  '.#ggmm#krrrk',
  '.#gggmm#####',
  '.#ggmmmggggm',
  '#fggmm######',
  '#ggmm#w#ww##',
  '#gmm#kk#kkkk',
  '.#mm########',
  '..##mmmgmmmm',
  '....########'
]

export const carrot = [
  '...........##...',
  '..........#fg#..',
  '.......##.#gg#..',
  '......#fg#gg####',
  '......#ggmg#fffg',
  '.....###gmgmggm#',
  '....#hhy##mmm##.',
  '....#hyyoo###...',
  '...#hyoyyoo#....',
  '...#hyyooo#.....',
  '..#hyoooy#......',
  '..#hyyoo#.......',
  '.#hyooo#........',
  '.#yoo##.........',
  '#yo##...........',
  '###.............'
]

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

const designs = {
  'Kernel King': [king, fist],
  Glitchwing: [moth, wing],
  Lockjaw: [jaw, pincer],
  'Cache Kraken': [kraken, tentacle],
  'Rotor Rex': [rotor, turbine],
  'Fork Bomb': [slime, slime]
}

export function createBoss(name) {
  const [face, arm] = designs[name]
  const kingBoss = face === king
  const flying = face === moth
  const root = new T.Group()
  const body = blocks(face, 5, true)
  const left = blocks(arm, 3, face === slime)
  const right = left.clone()
  right.scale.x = -1
  root.add(body, left, right)
  const fans = []
  if (face === rotor) {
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
    for (const [i, part] of [left, right].entries()) {
      const side = i ? 1 : -1
      const pulse = Math.sin(t * (flying ? 12 : 4) + (flying ? 0 : i))
      part.position.set(side * (kingBoss ? 16.4 : 13.4), (kingBoss ? -7 : 0) + pulse * 1.55, flying ? -2 : 4)
      part.rotation.z = side * ((flying ? .32 : .15) * pulse + (kingBoss ? .45 : .1))
      part.rotation.y = side * (flying ? .52 * pulse - .25 : -.16)
      if (face === slime) {
        part.scale.setScalar(.48)
        part.position.set(side * (14 + pulse * 2), pulse * 6, 3)
      } else if (face === kraken) {
        part.position.y = -3 + pulse * 4
        part.rotation.z = side * .6 * pulse
      } else if (face === rotor) {
        part.position.y = 1.8
        part.rotation.z = t * 4 * side
      }
    }
  }
  return { root, pose }
}

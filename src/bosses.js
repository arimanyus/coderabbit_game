// Both renderers reflect each boss's half-pattern around its center seam.
export const palette = {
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

export const designs = {
  'Kernel King': [king, fist],
  Glitchwing: [moth, wing],
  Lockjaw: [jaw, pincer],
  'Cache Kraken': [kraken, tentacle],
  'Rotor Rex': [rotor, turbine],
  'Fork Bomb': [slime, slime]
}

export function armPose(name, side, t) {
  const flying = name === 'Glitchwing', crown = name === 'Kernel King'
  const pulse = Math.sin(t * (flying ? 12 : 4) + (flying || side < 0 ? 0 : 1))
  const x = side * (crown ? 16.4 : 13.4)
  if (name === 'Fork Bomb') return { x: side * (14 + pulse * 2), y: pulse * 6, angle: 0 }
  if (name === 'Cache Kraken') return { x, y: -3 + pulse * 4, angle: side * .6 * pulse }
  if (name === 'Rotor Rex') return { x, y: 1.8, angle: t * 4 * side }
  return {
    x, y: (crown ? -7 : 0) + pulse * 1.55,
    angle: side * ((flying ? .32 : .15) * pulse + (crown ? .45 : .1)),
    tilt: side * (flying ? .52 * pulse - .25 : -.16)
  }
}

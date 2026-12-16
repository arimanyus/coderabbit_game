import { BLAST, END, HZ, clamp, ghostX, lockRadius } from './game.js'

export const unit = n => clamp(n, 0, 1)
function fade(value, start, end) {
  const u = unit((value - start) / (end - start))
  return u * u * (3 - 2 * u)
}

// Start the scenery transition before combat, then reveal the next chip directly.
export function arenaTransition({ bosses, tick, chip }) {
  const boss = bosses.find(b => tick > b.start - HZ && tick < b.end)
  const last = boss?.locks.at(-1).tick
  const weight = boss ? fade(tick, boss.start - HZ, boss.start + 12) * (1 - fade(tick, last, boss.end)) : 0
  const next = boss?.end === END && tick >= last
  return { theme: boss?.arena, weight, next, palette: (next ? chip : chip - 1) % 3 }
}

export function dangerZones(run, fight, next) {
  if (fight.name === 'Rotor Rex') return [[Math.max(-4, next.target - BLAST), Math.min(4, next.target + BLAST)]]
  if (fight.name === 'Fork Bomb') return [[-4, next.x - lockRadius(run)], [next.x + lockRadius(run), 4]]
  return []
}

const SEATS_WIDE = [0, 8, 2, 6, 4]
const SEATS_NARROW = [0, 1, 2, 3, 4]

// Follow the recorded path a little later in each row, keeping the whole squad on the road.
export function formation(run, t, narrow, place) {
  const count = run.squad - 1
  const cols = clamp(Math.ceil(Math.sqrt(2 * count)), 1, 9)
  const spacing = count > 4 * cols ? .46 : .61
  const seats = run.squad > 9 ? SEATS_WIDE : SEATS_NARROW
  const edge = (narrow ? 3.16 : 3.63) - (cols - 1) * .32
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols)
    const offset = (i % cols) - (Math.min(cols, count - row * cols) - 1) / 2
    const tail = run.tick ? ghostX(run.trace, run.tick - 3 - row * 2) : run.x
    const x = clamp(tail, -edge, edge) + offset * .64
    const z = -1.04 - row * spacing - .11 * (i % 2)
    const hop = .19 * Math.abs(Math.sin(t * 11 - row * .8 + i * .13))
    const seat = seats.indexOf(i)
    place(x, hop, z, seat < run.riders ? seat : -1, i)
  }
}

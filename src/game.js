export const HZ = 60
export const END = 30 * HZ
export const BOSS = 25 * HZ
export const RIDE = 5 * HZ
export const MAX = 36
export const RECRUITS = 5
export const CHARGE = 540
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const mounted = run => run.tick < run.rideEnd
export const multiplier = chain => Math.min(4, 1 + Math.floor(chain / 12))
export const distance = tick => (tick / HZ) * (14 + 3 * tick / END)
export const gateSide = x => x < -.24 ? 0 : x > .24 ? 1 : -1
export const countAfter = (n, gate) => gate[0] === '+' ? n + Number(gate.slice(1)) : n * Number(gate.slice(1))

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function course(seed) {
  const rand = random(seed)
  const gates = [
    ['+4', '×3'], ['×2', '+7'], ['+10', '×2'], ['×2', '+14'],
    ['+16', '×2'], ['×2', '+18'], ['+24', '×2']
  ].map((options, i) => ({
    tick: 111 + i * 215,
    options: seed !== 42 && rand() < .5 ? options.reverse() : options
  }))
  const waves = []
  for (let i = 0, tick = 0; tick < BOSS - 55; i++, tick += i < 6 ? 83 : 69) {
    const columns = i === 0 ? 3 : 4 + i % 3
    const ranks = i === 0 ? 2 : i < 7 ? 3 : 4
    const side = rand() < .5 ? -1 : 1
    const type = i % 3
    const start = i === 0 ? 0 : side * (1 + rand() * .75)
    waves.push({ tick, columns, ranks, type, start, side, speed: 11 + rand() * 3 + i * .15 })
  }
  return { gates, waves, locks: [1, -1, 1].map((s, i) => ({
    x: s * (1.35 + rand()), tick: BOSS + 72 + i * 90
  })) }
}

// Every steering sample is a single base-62 character. Reserve calls are sparse.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
export const ghostX = (trace, tick) => (alphabet.indexOf(trace[Math.max(0, tick - 1)]) - 30) / 10

export function createRun(seed, challenge = null) {
  const { gates, waves, locks } = course(seed)
  const start = challenge ? clamp(challenge.at - 3 * HZ, 0, END - 5 * HZ) : 0
  const run = {
    seed, gates, waves, locks, challenge, start, tick: 0, end: challenge ? start + 5 * HZ : END,
    x: 0, aim: 0, trace: '', calls: [], request: false, charge: CHARGE / 2,
    squad: 1, peak: 1, nextGate: 0, choices: [], losses: [], recruits: 0,
    bugs: [], pulses: [], warnings: [], events: [], wave: 0, nextPulse: 1,
    hits: 0, score: 0, chain: 0, longest: 0, recordAt: -1, broken: 0, nextLock: 0,
    rideEnd: 0, shieldEnd: 0, overdrive: 0
  }
  if (start) replay(run, challenge, start)
  return run
}

export function requestBackup(run) {
  if (run.charge < CHARGE || run.tick >= run.end) return false
  run.request = true
  return true
}

function event(run, type, x, z, text = '') {
  run.events.push({ tick: run.tick, type, x, z, text })
}

function recruit(run, amount, call) {
  const extra = Math.max(0, run.squad + amount - MAX)
  run.squad += amount - extra
  run.recruits += amount - extra
  run.peak = Math.max(run.peak, run.squad)
  run.score += amount * 30
  if (extra) run.overdrive = run.tick + 90
  const label = call ? 'Backup' : 'Squad'
  event(run, 'join', run.x, 0, extra ? `Rush! +${extra * 30}` : `${label} +${amount}`)
}

function hurt(run, amount, x) {
  if (mounted(run) || run.tick < run.shieldEnd) return
  const lost = Math.min(run.squad - 1, amount)
  run.squad -= lost
  run.chain = 0
  run.shieldEnd = run.tick + 26
  run.losses.push({ tick: run.tick, lost })
  event(run, 'hurt', x, 0, lost ? `−${lost} squad` : 'Chain lost')
}

function enterGate(run, gate) {
  const side = gateSide(run.x)
  const sizes = gate.options.map(option => countAfter(run.squad, option))
  const growth = side < 0 ? 0 : sizes[side] - run.squad
  const shortfall = Math.max(...sizes) - run.squad - growth
  run.choices.push({ tick: run.tick, side, growth, shortfall })
  if (side < 0) event(run, 'skip', 0, 0, 'Missed gate')
  else recruit(run, growth, false)
  run.nextGate++
}

function spawn(run, wave) {
  const { columns, ranks, start, type, speed, side } = wave
  for (let i = 0; i < ranks; i++) {
    for (let j = 0; j < columns; j++) {
      const offset = j - (columns - 1) / 2
      const critical = i === 1 && j === Math.floor(columns / 2) && wave.tick !== 0
      const x = start + offset * .79
      const z = (wave.tick ? 23 : 10) + i * 1.2 + (type === 0 ? Math.abs(offset) * .96 : 0)
      const health = critical ? 3 + Math.floor(run.wave / 6) : type === 2 ? 2 : 1
      run.bugs.push({
        x, z, home: x, speed, type, side, critical, health,
        age: 0, flash: 0, phase: i + j, alignment: offset
      })
    }
  }
}

function removeBug(run, bug) {
  bug.health = 0
  run.hits++
  run.chain++
  run.charge = Math.min(CHARGE, run.charge + 4)
  if (run.chain > run.longest) {
    run.longest = run.chain
    run.recordAt = run.tick
  }
  run.score += (bug.critical ? 200 : 40) * multiplier(run.chain)
  event(run, bug.critical ? 'critical' : 'pop', bug.x, bug.z)
  if (run.chain === 5 && !run.rideEnd && run.tick <= BOSS - RIDE) {
    run.rideEnd = run.tick + RIDE
    event(run, 'ride', run.x, 0, 'Bug ride!')
  }
}

function advanceArmies(run) {
  for (const b of run.bugs) {
    b.age++
    const t = b.age / HZ
    // Wedges sweep together, columns cross the highway, pincers close on the leader.
    if (b.z > 4) {
      if (b.type === 0) b.x = b.home + b.side * .78 * Math.sin(t * 4)
      if (b.type === 1) b.x = b.home - b.side * Math.min(3.55, t * 2.45)
      if (b.type === 2) b.x += (run.x + b.alignment * Math.min(1.2, b.z / 13) - b.x) * .028
      b.x = clamp(b.x, -3.64, 3.64)
    }
    b.z -= b.speed * (b.z < 4 ? 1.28 : 1) / HZ
    if (b.critical && b.age === 33) {
      run.warnings.push({ x: run.x, from: b.x, z: b.z, tick: run.tick + 52, radius: .92 })
    }
    if (b.z > .25) continue
    if (Math.abs(b.x - run.x) < (mounted(run) ? 1.64 : .66)) {
      if (mounted(run)) removeBug(run, b)
      else hurt(run, b.critical ? 5 : 2, b.x)
    }
    b.health = 0
  }
  for (const mark of run.warnings) {
    if (run.tick !== mark.tick) continue
    if (Math.abs(run.x - mark.x) < mark.radius) hurt(run, 4 + Math.floor(run.squad / 6), mark.x)
    else {
      run.score += 100
      event(run, 'dodge', mark.x, 0)
    }
  }
  run.warnings = run.warnings.filter(m => m.tick > run.tick)
}

// A larger formation covers more road, attacks faster and clears denser packs.
function patch(run) {
  const rush = run.tick < run.overdrive
  if (run.tick >= run.nextPulse) {
    run.nextPulse = run.tick + (rush ? 4 : Math.max(6, 10 - Math.floor(run.squad / 6)))
    const lanes = Math.min(9, 1 + Math.floor(run.squad / 3))
    for (let i = 0; i < lanes; i++) {
      const x = clamp(run.x + (i - (lanes - 1) / 2) * .64, -3.72, 3.72)
      run.pulses.push({ x, z: .5, energy: 1 + Math.floor(run.squad / 12) + Number(rush) })
    }
  }
  for (const p of run.pulses) {
    p.z += .57
    for (const b of run.bugs) {
      if (!b.health || Math.abs(b.z - p.z) > .53 || Math.abs(b.x - p.x) > (b.critical ? .65 : .45)) continue
      const damage = Math.min(b.health, p.energy)
      b.health -= damage
      p.energy -= damage
      b.flash = run.tick + 4
      if (!b.health) removeBug(run, b)
      if (!p.energy) break
    }
  }
  run.pulses = run.pulses.filter(p => p.energy && p.z < (run.tick < BOSS ? 26 : 12))
  run.bugs = run.bugs.filter(b => b.health > 0)
}

export function step(run) {
  if (run.tick >= run.end) return
  run.tick++
  run.events = run.events.filter(e => run.tick - e.tick < 48)
  run.x = Math.round(clamp(run.x + clamp(run.aim - run.x, -.3, .3), -3, 3) * 10) / 10
  run.trace += alphabet[30 + Math.round(run.x * 10)]
  if (run.request) {
    run.request = false
    run.calls.push(run.tick)
    run.charge = 0
    run.shieldEnd = run.tick + HZ
    recruit(run, RECRUITS, true)
  }
  run.charge = Math.min(CHARGE, run.charge + 1)
  const gate = run.gates[run.nextGate]
  if (gate?.tick === run.tick) enterGate(run, gate)
  const wave = run.waves[run.wave]
  if (wave?.tick <= run.tick) {
    run.wave++
    spawn(run, wave)
  }
  advanceArmies(run)
  patch(run)
  const lock = run.locks[run.nextLock]
  if (lock?.tick === run.tick) {
    if (Math.abs(run.x - lock.x) < 1.05) {
      run.broken++
      run.score += 700 + (run.broken === 3 ? 2000 : 0)
      event(run, 'lock', lock.x, 0, run.broken === 3 ? 'Perfect merge!' : 'Lock broken')
    } else hurt(run, 8, run.x)
    run.nextLock++
  }
}

// Replay the original decisions before the five-second challenge, including backup.
function replay(run, { trace, calls }, until) {
  while (run.tick < until) {
    run.aim = ghostX(trace, run.tick + 1)
    if (calls.includes(run.tick + 1)) requestBackup(run)
    step(run)
  }
}
export function reviewLink(run) {
  const miss = run.choices.find(g => g.side === -1) || run.choices.find(g => g.shortfall)
  const at = miss?.tick ?? run.losses[0]?.tick ?? run.locks.at(-1).tick
  const packed = run.trace.replace(/(.)\1{2,61}/g, s => '-' + alphabet[s.length - 1] + s[0])
  return `#v2.${run.seed}.${at}.${run.calls.join(',')}.${packed}`
}
export function readReview(hash) {
  const parts = /^#v2\.(\d{1,8})\.(\d{1,4})\.([\d,]{0,60})\.([A-Za-z0-9-]{1,1800})$/.exec(hash)
  if (!parts) return null
  const [, seed, at, actions, packed] = parts
  const trace = packed.replace(/-(\w)(\w)/g, (_, n, x) => x.repeat(alphabet.indexOf(n) + 1))
  if (trace.length !== END || /[^A-Za-z0-8]/.test(trace) || +at < 1 || +at > END) return null
  const calls = actions ? actions.split(',').map(Number) : []
  const original = createRun(+seed)
  replay(original, { trace, calls }, END)
  if (original.calls.join(',') !== actions || original.trace !== trace) return null
  return { seed: +seed, at: +at, score: original.score, trace, calls }
}

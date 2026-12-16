export const HZ = 60
export const END = 30 * HZ
export const BOSS = 25 * HZ
export const RIDE = 5 * HZ
export const MAX = 45
export const RECRUITS = 5
export const PIGGYBACK = 3 * HZ
export const CHARGE = 540
export const LIVES = 3
export const SECURE = 3
export const CARROTS = 6
export const RUSH = 3 * HZ
export const HOLD = 15
export const BLAST = 1.65
export const FALL = 34
export const APPROACH = 66
const MID = 768, RESUME = 942
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
function compact(list, keep) {
  let write = 0
  for (let i = 0; i < list.length; i++) if (keep(list[i])) list[write++] = list[i]
  list.length = write
}
export const mounted = run => run.tick < run.rideEnd
export const rushing = run => run.tick < run.rushEnd
export const protectedTeam = run => mounted(run) || rushing(run) || run.tick < Math.max(run.shieldEnd, run.secureEnd)
export const multiplier = chain => Math.min(4, 1 + Math.floor(chain / 12))
export const distance = (tick, chip = 1) => (tick / HZ) * (14 + Math.min(chip - 1, 6) + 3 * tick / END)
export const gateSide = x => x < -.24 ? 0 : x > .24 ? 1 : -1
export const countAfter = (n, gate) => gate[0] === '+' ? n + Number(gate.slice(1)) : n * Number(gate.slice(1))

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const villains = [
  ['Glitchwing', 'ascii-rain'], ['Lockjaw', 'forge'], ['Kernel King', 'frost'],
  ['Cache Kraken', 'abyss'], ['Rotor Rex', 'storm'], ['Fork Bomb', 'ascii-wave']
]
export const currentBoss = run => run.bosses.find(b => run.tick >= b.start && run.tick < b.end)
export const lockRadius = run => Math.max(.65, 1.05 - .06 * (run.chip - 1))
export const incomingDrop = run => run.drops.find(d => d.tick > run.tick && d.tick - run.tick <= 96)
export const helicopter = run => run.waves.find(w => w.kind === 'diver' && w.tick - run.tick <= APPROACH && run.tick - w.tick < 64)

// Glitchwing swings the lane sideways, settling on the target before impact.
export function lockX(boss, lock, tick) {
  if (boss.name !== 'Glitchwing') return lock.x
  return lock.x - Math.sign(lock.x) * 2.6 * clamp((lock.tick - tick - 22) / 32, 0, 1)
}

function encounter([name, arena], start, end, chip, rand) {
  const count = start === MID ? (chip < 4 ? 2 : 3) : Math.min(5, chip + 2)
  const first = name === 'Lockjaw' || rand() < .5 ? 1 : -1
  const locks = Array.from({ length: count }, (_, i) => {
    const side = name === 'Kernel King' ? [1, -1, -1, 1, -1][i] : i % 2 ? -1 : 1
    const tick = count === 3 && start === BOSS ? start + 72 + i * 90 : start + Math.round((end - start - 30) * (i + 1) / count)
    const x = name === 'Fork Bomb' ? first * [2, 0, -2, 2, -2][i] : first * side * (1.35 + rand())
    return { x, tick, held: 0 }
  })
  return { name, arena, start, end, locks, broken: 0, next: 0 }
}

// Air traffic replaces ordinary waves between gates, leaving the boss lanes clear.
function airTraffic(waves, seed, chip) {
  const rand = random(seed + chip * 397)
  const drops = []
  for (const [i, pair] of [[449, 592], [1085, 1260]].entries()) {
    if (chip > 1 && rand() < .5) pair.reverse()
    const [tick, release] = pair
    const kind = chip > 1 && (chip + i) % 3 === 0 ? 'heart' : i ? 'backup' : 'rush'
    const x = seed === 42 && chip === 1 ? 1.9 : rand() < .5 ? -1.9 : 1.9
    drops.push({ tick, kind, x })
    const wave = waves.reduce((a, b) => Math.abs(b.tick - release) < Math.abs(a.tick - release) ? b : a)
    Object.assign(wave, {
      tick: release, kind: 'diver', columns: 4 + Math.min(2, chip - 1), ranks: 3,
      start: wave.side * 1.05, speed: 13 + Math.min(chip, 6)
    })
  }
  return drops
}

export function course(seed, chip = 1) {
  const rand = random(seed + (chip - 1) * 7919)
  const difficulty = Math.min(chip - 1, 8)
  const gates = [
    ['+4', '×3'], ['×2', '+7'], ['+10', '×2'], ['×2', '+14'],
    ['+16', '×2'], ['×2', '+18'], ['+24', '×2']
  ].map((options, i) => ({
    tick: 111 + i * 215,
    options: (seed !== 42 || chip > 1) && rand() < .5 ? options.reverse() : options
  }))
  const waves = []
  const deck = ['leech', 'wasp', 'splitter', 'flaky', 'bulwark', 'splitter', 'bug', 'leech']
  for (let i = 0, tick = 0; tick < BOSS - 80; i++, tick += (i < 6 ? 83 : 69) - difficulty * 3) {
    if (tick >= MID - 80 && tick < RESUME) continue
    const kind = chip === 1 && i < 6 ? ['bug', 'bug', 'flaky', 'wasp', 'bulwark', 'wasp'][i]
      : deck[(i + chip + seed) % deck.length]
    const columns = i === 0 ? 3 : kind === 'bulwark' ? 4 : 4 + i % 3
    const ranks = i === 0 ? 2 : i < 7 ? 3 : 4
    const side = rand() < .5 ? -1 : 1
    const type = i % 3
    const start = i === 0 ? 0 : side * (1 + rand() * .75)
    waves.push({ tick, columns, ranks, type, kind, start, side, speed: 11 + rand() * 3 + i * .15 + difficulty * .65 })
  }
  const drops = airTraffic(waves, seed, chip)
  const rotation = (2 * (chip - 1) + Math.floor((chip - 1) / 3) + seed) % villains.length
  const bosses = [encounter(villains[rotation], MID, RESUME, chip, rand),
    encounter(villains[(rotation + 1) % villains.length], BOSS, END, chip, rand)]
  const pickups = [48, 183, 375, 610, 1030, 1250, 1444].flatMap((at, i) => {
    const x = seed === 42 && chip === 1 ? [-1, 1, -1, 1, -1, 1, -1][i] : rand() < .5 ? -1 : 1
    return [0, 1, 2].map(j => ({ tick: at + j * 14, x: x * (1.56 + j * .25) }))
  })
  return { gates, waves, bosses, pickups, drops }
}

// Every steering sample is a single base-62 character. Reserve calls are sparse.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
export const ghostX = (trace, tick) => (alphabet.indexOf(trace[Math.max(0, tick - 1)]) - 30) / 10

function chipState(seed, chip) {
  return {
    ...course(seed, chip), chip, tick: 0, trace: '', calls: [], nextGate: 0, choices: [], losses: [],
    bugs: [], pulses: [], warnings: [], events: [], wave: 0, nextPulse: 1, boosts: [],
    rideEnd: 0, shieldEnd: 0, secureEnd: 0, backupReady: -Infinity, rushReady: -Infinity
  }
}

export function createRun(seed, challenge = null) {
  const start = challenge ? clamp(challenge.at - 3 * HZ, 0, END - 5 * HZ) : 0
  const run = {
    ...chipState(seed, 1), seed, challenge, start, end: challenge ? start + 5 * HZ : END,
    x: 0, aim: 0, request: false, charge: CHARGE / 2, squad: 1, peak: 1,
    hits: 0, score: 0, chain: 0, longest: 0, recordAt: -1,
    lives: LIVES, cause: '', history: [], traveled: 0, perfect: false, rode: false, patches: 0, scans: 0,
    carrots: 0, collected: 0, rushEnd: 0, boost: false, defeated: 0, deliveries: 0,
    riders: 0, riderEnd: 0, overdrive: 0
  }
  if (start) replay(run, challenge, start)
  return run
}

export function requestBackup(run) {
  if (run.request || run.charge < CHARGE || run.tick >= run.end) return false
  run.request = true
  return true
}

export function requestRush(run) {
  if (run.boost || run.carrots < CARROTS || rushing(run) || run.tick >= run.end) return false
  run.boost = true
  return true
}

// Give one actionable reason, anchored to the matching button, not a running tutorial.
export function abilityCue(run) {
  const backup = run.charge === CHARGE && !run.request
  const rush = run.carrots === CARROTS && !run.boost && !rushing(run)
  if (!backup && !rush) return
  const boss = currentBoss(run)
  if (boss) {
    const next = boss.locks[boss.next]
    if (rush && next && next.tick - run.tick < HZ && atRisk(run, boss, next)) {
      return { id: 'rush', reason: 'Save a miss' }
    }
    return
  }
  if (!protectedTeam(run) && run.warnings.some(m => Math.abs(m.x - run.x) < m.radius)) {
    return { id: backup ? 'backup' : 'rush', reason: 'Block strike' }
  }
  const gate = run.gates[run.nextGate]
  const option = gate?.options[gateSide(run.x)]
  if (backup && run.squad < MAX && option?.startsWith('×') && gate.tick - run.tick <= 96) {
    return { id: 'backup', reason: `+${RECRUITS} before ${option}` }
  }
  const drop = incomingDrop(run)
  if (drop && ((drop.kind === 'rush' && rush) || (drop.kind === 'backup' && backup))) {
    return { id: drop.kind, reason: 'Use before refill' }
  }
  if (rush && helicopter(run)) return { id: 'rush', reason: 'Stop the swarm' }
  if (rush && run.bugs.some(b => b.armor)) return { id: 'rush', reason: 'Break armor' }
  if (rush && run.bugs.some(b => b.kind === 'splitter')) return { id: 'rush', reason: 'Stop splits' }
  if (rush && run.tick - run.rushReady < 100) return { id: 'rush', reason: 'Blast through' }
  if (backup && run.tick - run.backupReady < 100) {
    return { id: 'backup', reason: run.squad === MAX ? `+${RECRUITS} riders` : `+${RECRUITS} rabbits` }
  }
}

function updateReady(run) {
  if (run.charge < CHARGE) run.backupReady = -Infinity
  else if (run.backupReady < 0) run.backupReady = run.tick
  if (run.carrots < CARROTS || rushing(run)) run.rushReady = -Infinity
  else if (run.rushReady < 0) run.rushReady = run.tick
  if (run.tick !== 1 && (run.tick === run.backupReady || run.tick === run.rushReady)) event(run, 'ready', run.x, 0)
}

function supply(run) {
  const drop = run.drops[0]
  if (drop?.tick !== run.tick) return
  run.drops.shift()
  if (Math.abs(drop.x - run.x) > .95) return
  run.deliveries++
  run.score += 500
  let reward
  if (drop.kind === 'backup') {
    run.charge = CHARGE
    reward = 'Backup full!'
  } else if (drop.kind === 'rush') {
    run.carrots = CARROTS
    reward = 'Rush full!'
  } else if (run.lives < LIVES) {
    run.lives++
    reward = '+1 life'
  } else {
    run.shieldEnd = run.tick + 3 * HZ
    reward = 'Shield 3s'
  }
  event(run, 'supply', drop.x, 0, reward)
}

function collectCarrots(run) {
  if (run.boost) {
    run.boost = false
    run.boosts.push(run.tick)
    run.carrots = 0
    run.rushEnd = run.tick + RUSH
    run.nextPulse = run.tick
    event(run, 'rush', run.x, 0, 'Carrot rush!')
  }
  const carrot = run.pickups[0]
  if (carrot?.tick !== run.tick) return
  run.pickups.shift()
  if (Math.abs(run.x - carrot.x) > .82) return
  run.score += 100
  run.collected++
  const ready = run.carrots === CARROTS - 1
  run.carrots = Math.min(CARROTS, run.carrots + 1)
  event(run, 'carrot', carrot.x, 0, ready ? 'Rush ready!' : '')
}

function event(run, type, x, z, text = '') {
  if (run.verifying) return
  run.events.push({ tick: run.tick, type, x, z, text })
}

function recruit(run, amount, call) {
  const extra = Math.max(0, run.squad + amount - MAX)
  run.squad += amount - extra
  run.peak = Math.max(run.peak, run.squad)
  run.score += amount * 30
  // Gate overflow boosts fire rate. Spare Backup recruits also ride on the squad.
  let label = `${call ? 'Backup' : 'Squad'} +${amount}`
  if (extra && call) {
    run.riders = extra
    run.riderEnd = run.tick + PIGGYBACK
    label = `+${extra} rider${extra === 1 ? '' : 's'}!`
  } else if (extra) {
    run.overdrive = run.tick + 90
    label = `Overdrive +${extra * 30}`
  }
  event(run, 'join', run.x, 0, label)
}

function hurt(run, amount, x, danger = '') {
  const lock = danger === 'lock'
  if (!lock && protectedTeam(run)) return
  const lostLife = lock || danger === 'heavy' || (danger === 'strike' && run.squad === 1)
  const lost = Math.min(run.squad - 1, amount)
  run.squad -= lost
  run.riders = Math.min(run.riders, run.squad - 1)
  run.chain = 0
  run.shieldEnd = run.tick + (lostLife ? HZ : 26)
  run.losses.push({ tick: run.tick, lost })
  if (lostLife) {
    run.lives = Math.max(0, run.lives - 1)
    if (!run.lives) run.cause = lock ? `${currentBoss(run).name} caught you outside the green lane.`
      : danger === 'heavy' ? 'A heavy strike broke through your squad.' : 'A red strike caught you without backup.'
    event(run, 'life', x, 0, lock ? 'Boss hit · −1 life' : 'Strike · −1 life')
  } else event(run, 'hurt', x, 0, lost ? `−${lost} squad` : 'Chain lost')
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
  const { columns, ranks, start, type, speed, side, kind } = wave
  const air = kind === 'diver'
  for (let i = 0; i < ranks; i++) {
    for (let j = 0; j < columns; j++) {
      const offset = j - (columns - 1) / 2
      const critical = !air && i === 1 && j === Math.floor(columns / 2) && wave.tick !== 0
      const x = start + offset * .79
      const z = (air ? 11 : wave.tick ? 23 : 10) + i * 1.2 + (!air && type === 0 ? Math.abs(offset) * .96 : 0)
      const armor = kind === 'bulwark' && i === 0
      const strength = armor ? 8 : critical ? 3 + Math.floor(run.wave / 6) : ['bug', 'bulwark', 'wasp'].includes(kind) ? 1 : 2
      const health = strength + Math.min(4, Math.floor(run.chip / 2))
      run.bugs.push({
        x, z, home: x, speed, type, side, critical, health, armor, fall: air ? FALL + 9 * i : 0,
        kind: critical ? 'critical' : kind === 'bulwark' && !armor ? 'bug' : kind,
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
    run.recordAt = (run.chip - 1) * END + run.tick
  }
  run.score += (bug.critical ? 200 : bug.armor ? 120 : 40) * multiplier(run.chain)
  event(run, bug.critical ? 'critical' : 'pop', bug.x, bug.z)
  if (bug.critical && run.tick >= run.secureEnd && run.tick < BOSS) run.patches++
  if (run.chain >= 5 && !run.rideEnd && run.tick <= BOSS - RIDE) {
    run.rideEnd = run.tick + RIDE
    run.rode = true
    event(run, 'ride', run.x, 0, 'Bug ride!')
  }
}

function advanceArmies(run) {
  for (const b of run.bugs) {
    b.age++
    if (b.age < b.fall) {
      b.x = b.home - b.alignment * .79 * (1 - b.age / b.fall)
      continue
    }
    const t = b.age / HZ
    if (b.z > 4) {
      if (b.kind === 'wasp') b.x = b.home + Math.sin(t * 7 + b.phase * .4) * 1.23
      else if (b.kind === 'leech') b.x += clamp(run.x - b.x, -.068, .068)
      else if (b.kind === 'diver') b.x = b.home + b.alignment * (b.age - b.fall) * .036
      else if (b.kind === 'bit') b.x += b.side * .055
      else if (b.armor) b.x += (run.x + b.alignment * 1.12 - b.x) * .032
      else if (b.type === 0) b.x = b.home + b.side * .78 * Math.sin(t * 4)
      else if (b.type === 1) b.x = b.home - b.side * Math.min(3.55, t * 2.45)
      else b.x += (run.x + b.alignment * Math.min(1.2, b.z / 13) - b.x) * .028
      b.x = clamp(b.x, -3.64, 3.64)
    }
    b.z -= b.speed * (b.kind === 'wasp' && b.z < 12 ? 2.2 : b.z < 4 ? 1.28 : 1) / HZ
    if (b.critical && b.age === 21) {
      const delay = Math.max(29, 52 - (run.chip - 1) * 4)
      const heavy = run.chip > 1 && run.wave % Math.max(2, 5 - run.chip) === 0
      run.warnings.push({ x: run.x, from: b.x, z: b.z, tick: run.tick + delay, delay, heavy, radius: heavy ? 1.62 : .92 })
    }
    if (b.z > .25) continue
    if (Math.abs(b.x - run.x) < (mounted(run) ? 1.64 : .66)) {
      if (mounted(run)) removeBug(run, b)
      else if (b.kind === 'leech' && !protectedTeam(run)) {
        hurt(run, 2, b.x)
        run.charge = Math.max(0, run.charge - CHARGE / 3)
        event(run, 'drain', b.x, 0, 'Backup drained!')
      } else hurt(run, b.armor ? 9 : b.critical || b.kind === 'wasp' || b.kind === 'diver' ? 5 : 2, b.x)
    }
    b.health = 0
  }
  for (const mark of run.warnings) {
    if (run.tick !== mark.tick) continue
    if (Math.abs(run.x - mark.x) >= mark.radius) {
      run.score += 100
      event(run, 'dodge', mark.x, 0)
    } else if (rushing(run) || run.tick - (run.calls.at(-1) ?? -HZ) < HZ) {
      run.score += 250
      event(run, 'block', run.x, 0, 'Blocked! +250')
    } else hurt(run, 5 + Math.floor(run.squad / 4), mark.x, mark.heavy ? 'heavy' : 'strike')
  }
  compact(run.warnings, m => m.tick > run.tick)
}

// A larger formation covers more road, attacks faster and clears denser packs.
function patch(run) {
  const boost = rushing(run)
  const rush = boost || run.riders > 0 || run.tick < run.overdrive
  if (run.tick >= run.nextPulse) {
    run.nextPulse = run.tick + (rush ? 4 : Math.max(6, 10 - Math.floor(run.squad / 6)))
    const lanes = boost ? 11 : Math.min(9, 1 + Math.floor(run.squad / 3))
    for (let i = 0; i < lanes; i++) {
      const x = clamp(run.x + (i - (lanes - 1) / 2) * .64, -3.72, 3.72)
      run.pulses.push({ x, z: .5, energy: boost ? 16 : 1 + Math.floor(run.squad / 12) + Number(rush), boost })
    }
  }
  // A volley shares one depth. Check its whole row against the swarm once,
  // preserving bug order (including bits that split during this same volley).
  const targets = []
  let depth
  for (const p of run.pulses) {
    p.z += .57
    if (depth !== p.z) {
      depth = p.z
      targets.length = 0
      for (const b of run.bugs) {
        if (b.health && b.age >= b.fall && Math.abs(b.z - depth) <= .53) targets.push(b)
      }
    }
    for (const b of targets) {
      if (!b.health || Math.abs(b.x - p.x) > (b.critical ? .65 : .45)) continue
      const damage = Math.min(b.health, p.energy, b.armor && !p.boost ? 1 : Infinity)
      b.health -= damage
      p.energy = b.armor && !p.boost ? 0 : p.energy - damage
      b.flash = run.tick + 4
      if (!b.health) {
        removeBug(run, b)
        if (b.kind === 'splitter' && p.boost) run.score += 80 * multiplier(run.chain)
        if (b.kind === 'splitter' && !p.boost && b.z > 3) {
          for (const side of [-1, 1]) {
            const bit = { ...b, kind: 'bit', x: clamp(b.x + side * .48, -3.64, 3.64), side, health: 1, speed: b.speed * 1.5 }
            run.bugs.push(bit)
            targets.push(bit)
          }
        }
      }
      if (!p.energy) break
    }
  }
  const limit = run.tick < BOSS ? 16 : 12
  compact(run.pulses, p => p.energy && p.z < limit)
  compact(run.bugs, b => b.health > 0)
}

function targetDrop(run, boss) {
  const lock = boss.locks[boss.next]
  if (boss.name !== 'Rotor Rex' || !lock) return
  lock.target = run.x
  lock.x = run.x > 0 ? -2 : 2
}

function atRisk(run, boss, lock) {
  if (boss.name === 'Rotor Rex') return Math.abs(run.x - lock.target) < BLAST
  if (boss.name === 'Cache Kraken') {
    if (lock.held === HOLD) return false
    if (lock.tick - run.tick + lock.held < HOLD) return true
  }
  return Math.abs(run.x - lock.x) >= lockRadius(run)
}

function fight(run, boss) {
  if (run.tick === boss.start) {
    run.bugs.length = run.pulses.length = run.warnings.length = 0
    targetDrop(run, boss)
    event(run, 'boss', 0, 12)
  }
  const lock = boss.locks[boss.next]
  if (!lock) return
  const inside = Math.abs(run.x - lock.x) < lockRadius(run)
  if (boss.name === 'Cache Kraken' && lock.tick - run.tick < 36 && lock.held < HOLD) {
    lock.held = inside ? lock.held + 1 : 0
  }
  if (lock.tick !== run.tick) return
  const miss = atRisk(run, boss, lock)
  boss.next++
  targetDrop(run, boss)
  if (miss && !rushing(run)) {
    const trapped = boss.name === 'Kernel King' && Math.abs(run.x + lock.x) < lockRadius(run)
    hurt(run, trapped ? Math.max(8, Math.ceil(run.squad / 2)) : 8, run.x, 'lock')
    if (trapped && run.cause) run.cause = 'Kernel King caught you on a red cross.'
    if (run.cause && boss.name === 'Rotor Rex') run.cause = 'Rotor Rex caught you in the drop zone.'
    if (run.cause && boss.name === 'Cache Kraken') run.cause = 'Cache Kraken broke your hold on the lane.'
    return
  }
  if (miss) run.rushEnd = run.tick
  boss.broken++
  const clear = boss.broken === boss.locks.length
  const heal = clear && boss.start === BOSS && run.lives < LIVES
  run.score += 700
  if (clear) {
    run.defeated++
    run.score += boss.start === BOSS ? 2000 : 1000
    if (boss.start === BOSS) run.perfect = true
    if (heal) run.lives++
  }
  const text = miss ? 'Carrot save!' : heal ? '+1 life' : clear ? `${boss.name} down!`
    : boss.name === 'Rotor Rex' || boss.name === 'Fork Bomb' ? 'Dodged!' : 'Lock broken'
  event(run, 'lock', run.x, 0, text)
}

export function step(run) {
  if (run.tick >= run.end) return
  run.tick++
  if (run.tick >= run.riderEnd) run.riders = 0
  run.x = Math.round(clamp(run.x + clamp(run.aim - run.x, -.3, .3), -3, 3) * 10) / 10
  if (!run.verifying) {
    if (run.events.length && run.tick - run.events[0].tick >= 48) compact(run.events, e => run.tick - e.tick < 48)
    run.trace += alphabet[30 + Math.round(run.x * 10)]
  }
  collectCarrots(run)
  if (run.request) {
    run.request = false
    run.calls.push(run.tick)
    run.charge = 0
    run.shieldEnd = Math.max(run.shieldEnd, run.tick + HZ)
    recruit(run, RECRUITS, true)
  }
  run.charge = Math.min(CHARGE, run.charge + 1)
  const boss = currentBoss(run)
  if (boss) {
    fight(run, boss)
    updateReady(run)
    return
  }
  supply(run)
  const gate = run.gates[run.nextGate]
  if (gate?.tick === run.tick) enterGate(run, gate)
  const wave = run.waves[run.wave]
  if (wave?.tick <= run.tick) {
    run.wave++
    spawn(run, wave)
    if (wave.kind === 'diver') event(run, 'drop', wave.start, 12)
  }
  advanceArmies(run)
  patch(run)
  if (run.patches >= SECURE && run.tick >= run.secureEnd && run.tick < BOSS) {
    // Resolve the sweep after collisions so a defeated crab can't trigger a nested sweep.
    for (const bug of run.bugs) removeBug(run, bug)
    run.bugs.length = run.warnings.length = 0
    run.patches = 0
    run.scans++
    run.secureEnd = run.tick + 3 * HZ
    event(run, 'secure', run.x, 0, 'CodeRabbit Secure')
  }
  updateReady(run)
}

const moves = run => ({ trace: run.trace, calls: run.calls, boosts: run.boosts })
export const recording = run => [...run.history, moves(run)]

// One chip is a checkpoint, not a timeout. Only the short replay ends on a timer.
export function playTick(run) {
  if (run.cause && !run.challenge) return
  step(run)
  if (run.tick !== END || run.cause || run.challenge) return
  run.history.push(moves(run))
  run.traveled += distance(END, run.chip)
  run.rushEnd = Math.max(0, run.rushEnd - END)
  run.riderEnd = Math.max(0, run.riderEnd - END)
  run.overdrive = Math.max(0, run.overdrive - END)
  Object.assign(run, chipState(run.seed, run.chip + 1))
  event(run, 'chip', run.x, 0, `Chip ${run.chip}`)
}

// The board receives steering and call times. It computes the score itself.
export function scoreRecording(seed, chips) {
  if (!Array.isArray(chips) || !chips.length || chips.length > 120) return null
  const run = createRun(seed)
  run.verifying = true
  for (const [i, chip] of chips.entries()) {
    const { trace, calls, boosts = [] } = chip ?? {}
    if (typeof trace !== 'string' || trace.length > END || run.chip !== i + 1 ||
        !Array.isArray(calls) || calls.length > 20 || !Array.isArray(boosts) || boosts.length > 5 ||
        (i < chips.length - 1 && trace.length !== END)) return null
    let call = 0, boost = 0
    for (let t = 0; t < trace.length; t++) {
      if (run.cause) return null
      run.aim = ghostX(trace, t + 1)
      if (calls[call] === t + 1) {
        if (!requestBackup(run)) return null
        call++
      }
      if (boosts[boost] === t + 1) {
        if (!requestRush(run)) return null
        boost++
      }
      playTick(run)
      if (run.x !== run.aim) return null
    }
    if (call !== calls.length || boost !== boosts.length) return null
  }
  return { score: run.score, chip: run.chip }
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
  const at = miss?.tick ?? run.losses[0]?.tick ?? run.bosses.at(-1).locks.at(-1).tick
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

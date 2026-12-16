import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BOSS, CARROTS, CHARGE, END, HZ, MAX, PIGGYBACK, RIDE, abilityCue, course, createRun, currentBoss, distance, ghostX, helicopter, lockX,
  mounted, multiplier, playTick, readReview, recording, requestBackup, requestRush, reviewLink, rushing, scoreRecording, step
} from '../src/game.js'

function advance(run, tick, aim = run.aim) {
  run.aim = aim
  while (run.tick < tick) step(run)
}

function reachFinal(run) {
  while (run.tick < BOSS) {
    const boss = currentBoss(run)
    run.aim = boss ? boss.locks[boss.next]?.x ?? 0 : run.warnings[0]?.x > 0 ? -1.8 : 1.8
    requestBackup(run)
    step(run)
    assert.ok(run.squad <= MAX && run.squad >= 1)
    assert.ok(!run.cause)
  }
  return currentBoss(run)
}

test('one straight course, seven pairs of gates, exactly one choice per crossing', () => {
  assert.ok(distance(HZ) > 14)
  assert.ok(distance(END) - distance(END - HZ) > distance(HZ))
  for (const [aim, expected] of [[-1.8, 5], [1.8, 3], [0, 1]]) {
    const run = createRun(42)
    assert.equal(run.gates.length, 7)
    advance(run, run.gates[0].tick - 1, aim)
    assert.equal(run.squad, 1)
    step(run)
    assert.equal(run.squad, expected)
    advance(run, 115, -aim)
    assert.equal(run.squad, expected)
    assert.equal(run.choices.length, 1)
  }
})

test('backup refills, cannot double-spend and multiplies with the team', () => {
  const run = createRun(42)
  assert.equal(requestBackup(run), false)
  advance(run, 255, -1.8)
  assert.equal(requestBackup(run), true)
  assert.equal(requestBackup(run), false)
  step(run)
  assert.equal(run.squad, 10)
  assert.ok(run.charge < CHARGE)
  assert.equal(requestBackup(run), false)
  advance(run, run.gates[1].tick)
  assert.equal(run.squad, 20)
  advance(run, 680)
  assert.ok(requestBackup(run))
  step(run)
  assert.deepEqual(run.calls, [256, 681])
})

test('only spare Backup recruits ride, and only for three seconds of faster fire', () => {
  assert.equal(MAX, 45)
  for (const [start, riders] of [[40, 0], [42, 2], [45, 5]]) {
    const run = createRun(42)
    run.waves = []
    run.squad = start
    run.charge = CHARGE
    assert.ok(requestBackup(run))
    step(run)
    assert.equal(run.squad, MAX)
    assert.equal(run.peak, MAX)
    assert.equal(run.riders, riders)
    assert.equal(run.nextPulse - run.tick, riders ? 4 : 6)
    advance(run, PIGGYBACK)
    assert.equal(run.riders, riders)
    step(run)
    assert.equal(run.riders, 0)
  }
  const run = createRun(42)
  run.squad = MAX
  advance(run, run.gates[0].tick, -1.8)
  assert.ok(run.overdrive > run.tick)
  assert.equal(run.riders, 0)
})

test('riders carry only their remaining boost time into the next chip', () => {
  const run = createRun(42)
  run.tick = END - HZ - 1
  run.squad = MAX
  run.charge = CHARGE
  run.bosses[1].next = run.bosses[1].locks.length
  requestBackup(run)
  for (let i = 0; i <= HZ; i++) playTick(run)
  assert.equal(run.chip, 2)
  assert.equal(run.riders, 5)
  assert.equal(run.riderEnd, PIGGYBACK - HZ)
  advance(run, run.riderEnd)
  assert.equal(run.riders, 0)
})

test('the squad size changes actual clear rate, not just the number of models', () => {
  const solo = createRun(42), group = createRun(42)
  group.squad = 18
  advance(solo, 105)
  advance(group, 105)
  assert.ok(group.hits > solo.hits)
  assert.ok(group.pulses.length > solo.pulses.length)
})

test('packs strafe and advance together, warn before attacking, and can be dodged', () => {
  const run = createRun(42)
  advance(run, 2)
  const a = run.bugs[0], b = run.bugs[1]
  const x = a.x, z = a.z, separation = b.x - x
  advance(run, 11)
  assert.ok(a.z < z)
  assert.notEqual(a.x, x)
  assert.ok(Math.abs(b.x - a.x - separation) < .001)
  advance(run, 105, 1.8)
  const mark = run.warnings[0]
  assert.ok(mark.tick - run.tick > 40)
  advance(run, run.gates[0].tick, mark.x)
  assert.equal(run.squad, 3)
  const dodge = structuredClone(run)
  advance(run, mark.tick, mark.x)
  advance(dodge, mark.tick, -mark.x)
  assert.ok(run.squad < dodge.squad)
  assert.ok(dodge.events.some(e => e.type === 'dodge'))
})

test('first five-fix chain grants one five-second beetle ride and protects the squad', () => {
  const run = createRun(42)
  advance(run, 160, -1.8)
  const end = run.rideEnd
  assert.ok(mounted(run))
  assert.equal(run.events.find(e => e.type === 'ride').tick, end - RIDE)
  advance(run, end - 1)
  assert.equal(run.losses.length, 0)
  step(run)
  assert.ok(!mounted(run))
  advance(run, END)
  assert.equal(run.rideEnd, end)
  assert.equal(multiplier(100), 4)
  assert.ok(run.losses.length > 0)
})

test('daily courses repeat by seed and all boss locks are reachable', () => {
  assert.deepEqual(course(42), course(42))
  assert.notDeepEqual(course(20261216), course(20261217))
  for (const seed of [42, 20261216, 20261217, 20270101]) {
    const run = createRun(seed)
    const final = reachFinal(run)
    const score = run.score
    for (const lock of final.locks) advance(run, lock.tick, lock.x)
    assert.equal(final.broken, 3)
    assert.equal(run.defeated, 2)
    assert.ok(run.score >= score + 4100)
    advance(run, END)
    step(run)
    assert.equal(run.tick, END)
    assert.equal(run.trace.length, END)
  }
})

test('review replays steering and backup timing into the same formation', () => {
  const original = createRun(42)
  advance(original, 255, -1.8)
  requestBackup(original)
  advance(original, END)
  const link = reviewLink(original)
  const review = readReview(link)
  assert.ok(link.length < 300)
  assert.equal(review.score, original.score)
  assert.equal(review.at, original.gates[2].tick)
  const clip = createRun(review.seed, review)
  assert.equal(clip.end - clip.start, 5 * HZ)
  assert.deepEqual(clip.calls, [256])
  const baseline = createRun(42)
  advance(baseline, 255, -1.8)
  requestBackup(baseline)
  advance(baseline, clip.start)
  assert.deepEqual(clip.bugs, baseline.bugs)
  assert.equal(clip.squad, baseline.squad)
  assert.equal(clip.score, baseline.score)
  while (clip.tick < clip.end) {
    clip.aim = ghostX(review.trace, clip.tick + 1)
    step(clip)
  }
  assert.equal(clip.trace, original.trace.slice(0, clip.end))
  assert.equal(readReview(link.replace('.256.', '.1.')), null)
  assert.equal(readReview(link.slice(0, -1)), null)
  assert.equal(readReview('#broken'), null)
})

test('three padlock bugs clear the board and shield the squad without recharging themselves', () => {
  const run = createRun(42)
  advance(run, 255, -1.8)
  requestBackup(run)
  while (!run.scans && run.tick < BOSS) playTick(run)
  assert.equal(run.scans, 1)
  assert.equal(run.bugs.length + run.warnings.length + run.patches, 0)
  assert.equal(run.secureEnd, run.tick + 3 * HZ)
  const losses = run.losses.length
  advance(run, run.secureEnd - 1)
  assert.equal(run.losses.length, losses)
  assert.equal(run.patches, 0)
})

test('a boss heal and the live squad carry over to a harder chip; its inputs reproduce the score', () => {
  const run = createRun(42)
  const first = reachFinal(run)
  for (const lock of first.locks) advance(run, lock.tick, lock.x)
  const { squad, score, hits, gates } = run
  advance(run, END - 1)
  playTick(run)
  assert.deepEqual([run.chip, run.tick, run.squad, run.score, run.hits], [2, 0, squad, score, hits])
  assert.notDeepEqual(run.gates, gates)
  assert.ok(run.waves.length > course(42).waves.length)
  const second = reachFinal(run)
  const log = recording(run)
  assert.deepEqual(scoreRecording(42, log), { score: run.score, chip: 2 })
  assert.equal(scoreRecording(42, [{ trace: 'A', calls: [] }]), null)
  assert.equal(scoreRecording(42, [{ trace: log[0].trace, calls: [1] }]), null)
  run.lives = 2
  for (const lock of second.locks) advance(run, lock.tick, lock.x)
  assert.equal(run.lives, 3)
})

test('solo strikes and missed green locks cost lives; zero lives ends a live run once', () => {
  const solo = createRun(42)
  for (let i = 0; i < END; i++) playTick(solo)
  assert.equal(solo.lives, 0)
  assert.match(solo.cause, /red strike/)
  assert.ok(solo.tick < BOSS)
  const boss = createRun(42)
  const final = reachFinal(boss)
  boss.aim = 0
  requestBackup(boss)
  for (let i = BOSS; i <= END; i++) playTick(boss)
  assert.equal(boss.lives, 0)
  assert.match(boss.cause, /Lockjaw/)
  assert.equal(boss.tick, final.locks[2].tick)
})

test('two carrot trails buy one lock rescue; replay validates the time of purchase', () => {
  const run = createRun(42)
  advance(run, 255, -1.8)
  assert.equal(run.carrots, 3)
  assert.equal(requestRush(run), false)
  requestBackup(run)
  advance(run, 860)
  const wing = currentBoss(run)
  assert.equal(wing.name, 'Glitchwing')
  assert.equal(wing.broken, 1)
  assert.equal(run.carrots, CARROTS)
  const miss = structuredClone(run)
  assert.ok(requestRush(run))
  assert.ok(!requestRush(run))
  advance(run, 911)
  assert.ok(rushing(run))
  step(run)
  advance(miss, 912)
  assert.equal(run.lives, miss.lives + 1)
  assert.equal(wing.broken, 2)
  assert.ok(!rushing(run))
  assert.equal(run.carrots, 0)
  const log = structuredClone(recording(run))
  assert.equal(scoreRecording(42, log).score, run.score)
  log[0].boosts = [12]
  assert.equal(scoreRecording(42, log), null)
})

test('boss rotation adds locks, moving targets and progressively tighter timing', () => {
  const seen = new Set()
  const arenas = new Set()
  for (let chip = 1; chip <= 3; chip++) {
    const { bosses: [mid, final] } = course(42, chip)
    assert.notEqual(mid.name, final.name)
    assert.equal(final.locks.length, chip + 2)
    for (const boss of [mid, final]) {
      const lock = boss.locks[0]
      const delta = Math.abs(lockX(boss, lock, boss.start) - lock.x)
      assert.equal(delta > 1, boss.name === 'Glitchwing')
      assert.equal(lockX(boss, lock, lock.tick), lock.x)
      seen.add(boss.name)
      arenas.add(boss.arena)
    }
  }
  assert.equal(seen.size, 6)
  assert.equal(arenas.size, 6)
})

test('bulwarks resist normal pulses while Carrot Rush breaks their armor', () => {
  const run = createRun(42)
  advance(run, 159, -1.8)
  advance(run, 235, 1.8)
  advance(run, 255, -1.8)
  requestBackup(run)
  advance(run, 353)
  assert.equal(run.carrots, CARROTS)
  assert.equal(run.bugs.filter(b => b.armor).length, 4)
  const boosted = structuredClone(run)
  requestRush(boosted)
  advance(run, 380)
  advance(boosted, 380)
  assert.ok(run.bugs.some(b => b.armor))
  assert.ok(!boosted.bugs.some(b => b.armor))
})

test('heavy strikes pierce a full squad and a King cross takes half its recruits', () => {
  const run = createRun(42)
  const first = reachFinal(run)
  for (const lock of first.locks) advance(run, lock.tick, lock.x)
  advance(run, END - 1)
  playTick(run)
  run.squad = MAX
  run.warnings.push({ x: run.x, radius: 1.62, heavy: true, tick: 1 })
  step(run)
  assert.equal(run.lives, 2)
  assert.ok(run.squad > 1)
  const king = run.bosses[0]
  assert.equal(king.name, 'Kernel King')
  run.tick = king.start - 1
  run.squad = MAX
  advance(run, king.locks[0].tick, -king.locks[0].x)
  assert.equal(run.lives, 1)
  assert.equal(run.squad, Math.floor(MAX / 2))
})

test('a well-timed block earns 250 and a crate can refill the spent ability', () => {
  const run = createRun(42)
  run.waves = []
  run.pickups = []
  run.charge = CHARGE
  run.warnings.push({ x: 0, tick: 2, radius: .92, heavy: true })
  run.drops = [{ tick: 3, kind: 'backup', x: 0 }, { tick: 4, kind: 'rush', x: 0 }, { tick: 5, kind: 'heart', x: 0 }]
  assert.deepEqual(abilityCue(run), { id: 'backup', reason: 'Block strike' })
  requestBackup(run)
  step(run)
  const before = run.score
  step(run)
  assert.equal(run.score - before, 250)
  assert.equal(run.lives, 3)
  assert.equal(requestBackup(run), false)
  step(run)
  assert.equal(run.charge, CHARGE)
  step(run)
  assert.equal(requestRush(run), true)
  run.lives--
  step(run)
  assert.equal(run.lives, 3)
  assert.equal(run.deliveries, 3)
})

test('airborne divers fan out from the chopper, then land in range of the squad', () => {
  const run = createRun(42)
  const wave = run.waves.find(w => w.kind === 'diver')
  run.waves = [wave]
  run.tick = wave.tick - 1
  assert.equal(helicopter(run), wave)
  step(run)
  assert.equal(run.bugs.length, wave.ranks * wave.columns)
  const first = run.bugs[0]
  assert.ok(Math.abs(first.x - wave.start) < .1)
  const z = first.z
  advance(run, wave.tick + first.fall - 2)
  assert.equal(first.z, z)
  assert.ok(Math.abs(first.x - wave.start) > 1)
  step(run)
  assert.ok(first.z < z)
})

test('leeches drain charge; Rush prevents a splitter from producing two fast bits', () => {
  const run = createRun(42)
  run.waves = []
  const bug = { kind: 'leech', health: 1, x: 0, z: .2, speed: 10, age: 0, fall: 0 }
  run.bugs.push(bug)
  const before = run.charge
  step(run)
  assert.equal(run.charge, before + 1 - CHARGE / 3)
  run.bugs.push({ ...bug, kind: 'splitter', health: 1, z: 6, type: 0, home: 0, side: 1 })
  run.pulses = [{ x: 0, z: 5.3, energy: 1 }]
  const boost = structuredClone(run)
  boost.pulses[0].boost = true
  step(run)
  step(boost)
  assert.deepEqual(run.bugs.map(b => b.kind), ['bit', 'bit'])
  assert.ok(run.bugs.every(b => b.speed > bug.speed))
  assert.equal(boost.bugs.length, 0)
})

test('the Kraken requires a hold; Rotor Rex targets the old position, not a fixed lane', () => {
  for (const seed of [45, 46]) {
    const run = createRun(seed)
    const boss = run.bosses[0]
    run.tick = boss.start - 1
    step(run)
    const lock = boss.locks[0]
    const safe = structuredClone(run)
    advance(safe, lock.tick, seed === 45 ? lock.x : -2.7)
    assert.equal(safe.bosses[0].broken, 1)
    advance(run, lock.tick - 4, 0)
    advance(run, lock.tick, seed === 45 ? lock.x : 0)
    assert.equal(run.lives, 2)
    assert.equal(boss.broken, 0)
  }
})

test('all six boss victories, airdrops and repeated ability calls replay for ranking', () => {
  const run = createRun(42)
  for (let i = 0; i < 3 * END && !run.cause; i++) {
    const fight = currentBoss(run)
    if (fight) run.aim = fight.locks[fight.next]?.x ?? 0
    else {
      const mark = run.warnings[0]
      run.aim = mark ? (mark.x > 0 ? -1.8 : 1.8) : run.drops[0]?.x ?? 1.8
      requestRush(run)
      requestBackup(run)
    }
    playTick(run)
  }
  assert.equal(run.defeated, 6)
  assert.ok(run.deliveries > 0)
  assert.ok(run.history.some(c => c.calls.length > 1 && c.boosts.length > 1))
  assert.deepEqual(scoreRecording(42, recording(run)), { score: run.score, chip: 4 })
})

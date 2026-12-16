import { HZ, CHARGE, MAX, RECRUITS, SECURE, CARROTS, HOLD, clamp, countAfter, gateSide, createRun, playTick, multiplier, mounted,
  abilityCue, currentBoss, helicopter, incomingDrop, protectedTeam, readReview, recording, requestBackup, requestRush, rushing } from './game.js'
import { boardTitle, dailySeed, leaderboard, playerEmail, playerName } from './scores.js'
import { presence } from './presence.js'
import { sound, unlock, chime, soundtrack } from './audio.js'

const $ = id => document.getElementById(id)
let canvas = $('world')
const dialog = $('dialog')
const touch = matchMedia('(pointer: coarse)')
const format = n => n.toLocaleString('en-US')
const scarves = [
  { name: 'Tangerine', color: 0xff5009, trim: 0xffcf61 },
  { name: 'Mint chip', color: 0x0aaf99, trim: 0xacedaf, goal: 'Ride a bug' },
  { name: 'Blue streak', color: 0x285eff, trim: 0x92f0ff, goal: 'Clear a chip boss' },
  { name: 'Gold rush', color: 0xffa709, trim: 0x6e235d, goal: `Reach a squad of ${MAX}` },
  { name: 'Air mail', color: 0xe81d68, trim: 0xffefd2, goal: 'Catch an airdrop' },
  { name: 'High voltage', color: 0x96db0c, trim: 0x30335c, goal: 'Beat four bosses' }
]
const profile = { best: {}, scarves: [true], scarf: 0, audio: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }
const storage = 'merge-rush:v3'
try {
  const old = JSON.parse(localStorage.getItem('merge-rush:v2') || localStorage.getItem('merge-rush:v1'))
  if (old) Object.assign(profile, old, { best: {} })
  Object.assign(profile, JSON.parse(localStorage.getItem(storage)))
} catch { /* Private window */ }
function save() {
  try { localStorage.setItem(storage, JSON.stringify(profile)) } catch { /* Still playable in memory */ }
}

let draw, loading = false, scheduled = 0
function invitation() {
  const race = /^#race\.(\d{1,8})\.(\d{1,12})$/.exec(location.hash)
  if (race) return { seed: Number(race[1]), score: Number(race[2]) }
  return readReview(location.hash)
}
let mode, run, previous
let invite = invitation()
let left = false, right = false, drag = null
let lastFrame = 0, lastDraw = 0, accumulator = 0

function setSound() {
  sound(profile.audio)
  $('audio').setAttribute('aria-label', profile.audio ? 'Mute sound' : 'Enable sound')
  $('audio').querySelector('use').setAttribute('href', profile.audio ? '#sound' : '#muted')
}
setSound()
$('audio').onclick = () => {
  profile.audio = !profile.audio
  setSound()
  unlock()
  save()
}

function setMode(value, newRun) {
  mode = value
  presence(mode, newRun)
  const home = value === 'home'
  $('app').classList.toggle('home', home)
  if (home) delete $('app').dataset.arena
  $('menu').hidden = $('info').hidden = $('wardrobe').hidden = !home
  $('stop').hidden = $('hud').hidden = home
  left = right = false
  drag = null
  lastFrame = performance.now()
  lastDraw = 0
  accumulator = 0
  if (value === 'running' && !scheduled) scheduled = requestAnimationFrame(frame)
}

function home() {
  dialog.close()
  setMode('home')
  $('menu').classList.toggle('reduced', profile.reduced)
  run = createRun(42)
  $('play').classList.toggle('challenge', !!invite)
  $('play').querySelector('span').textContent = invite ? 'Play challenge' : 'Start run'
  $('invite').hidden = !invite && !profile.best[42]
  $('invite').textContent = `Personal best  /  ${format(profile.best[42]?.score ?? 0)}`
  if (invite) $('invite').textContent = `${boardTitle(invite.seed)} · Beat ${format(invite.score)}`
  $('instruction').textContent = touch.matches ? 'Drag to steer · Collect 6 carrots for Rush' : '← → Steer    /    Space Backup    /    C Rush'
}

async function loadView() {
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' })
    if (gl) {
      const { createView } = await import('./view.js')
      const view = createView(canvas, gl)
      if (!gl.isContextLost()) {
        canvas.addEventListener('webglcontextlost', useCanvas, { once: true })
        draw = view
        return
      }
      view.dispose()
    }
  } catch (error) {
    console.warn('3D initialization failed. Starting Canvas instead.', error)
  }
  await useCanvas()
}

async function useCanvas() {
  if (loading) return
  loading = true
  canvas.removeEventListener('webglcontextlost', useCanvas)
  const previousView = draw
  draw = null
  try {
    previousView?.dispose()
  } catch (error) {
    console.warn('Could not release the previous renderer.', error)
  }
  try {
    const { createCanvasView } = await import('./canvas-view.js')
    // A canvas that acquired a GPU context can't switch to 2D in place.
    const next = canvas.cloneNode()
    draw = createCanvasView(next)
    canvas.replaceWith(next)
    canvas = next
    bindSteering()
    drag = null
    lastDraw = 0
    lastFrame = performance.now()
    if (mode !== 'home' && !scheduled) scheduled = requestAnimationFrame(frame)
  } catch (error) {
    if (mode !== 'home') home()
    $('error').hidden = false
    console.error(error)
  } finally {
    loading = false
  }
}

async function start(seed = 42, challenge = null) {
  if (loading || $('play').disabled) return
  unlock()
  dialog.close()
  if (!draw) {
    $('error').hidden = true
    const label = $('play').querySelector('span')
    const previousLabel = label.textContent
    label.textContent = 'Loading…'
    $('play').disabled = $('dailyRun').disabled = true
    try {
      await loadView()
      if (!draw) return
    } finally {
      $('play').disabled = $('dailyRun').disabled = false
      label.textContent = previousLabel
    }
  }
  dialog.close()
  run = createRun(seed, challenge)
  setMode('running', run)
  $('hud').style.setProperty('--team', `#${scarves[profile.scarf].color.toString(16).padStart(6, '0')}`)
  previous = profile.best[seed]
  hud()
}
function play() { start(invite?.seed, invite?.trace ? invite : null) }
function retry() { start(run.seed, run.challenge) }
$('play').onclick = play
$('dailyRun').onclick = () => start(dailySeed())
for (const [id, action] of [['backup', requestBackup], ['rush', requestRush]]) {
  $(id).onclick = () => {
    if (mode === 'running') action(run)
  }
  // The second thumb does not emit a click while the first is dragging.
  $(id).onpointerdown = e => {
    if (!e.isPrimary && mode === 'running') action(run)
  }
}

function modal(kicker, heading, html, choices) {
  $('heading').textContent = heading
  $('kicker').textContent = kicker
  $('details').innerHTML = html
  $('status').textContent = ''
  dialog.className = ''
  dialog.scrollTop = 0
  $('options').replaceChildren()
  for (const [label, action, style] of choices) {
    const button = document.createElement('button')
    button.textContent = label
    button.className = style ?? ''
    button.onclick = action
    $('options').append(button)
  }
  if (!dialog.open) dialog.showModal()
  $('options').querySelector('button:enabled')?.focus({ preventScroll: true })
}

function wardrobe() {
  modal('Squad locker', 'Scarves', 'Pick a uniform for the whole squad.', scarves.map((scarf, i) => [
    profile.scarves[i] ? scarf.name : scarf.goal, () => {
      profile.scarf = i
      save()
      dialog.close()
    }
  ]))
  Array.from($('options').children).forEach((button, i) => {
    const { color, trim } = scarves[i]
    const swatch = document.createElement('span')
    swatch.className = 'swatch'
    swatch.style.setProperty('--color', `#${color.toString(16).padStart(6, '0')}`)
    swatch.style.setProperty('--stripe', `#${trim.toString(16).padStart(6, '0')}`)
    button.prepend(swatch)
    button.disabled = !profile.scarves[i]
    button.setAttribute('aria-pressed', i === profile.scarf)
  })
}
$('wardrobe').onclick = wardrobe

function motionOption(render) {
  return [`Reduced effects: ${profile.reduced ? 'on' : 'off'}`, () => {
    profile.reduced = !profile.reduced
    $('menu').classList.toggle('reduced', profile.reduced)
    save()
    render()
  }]
}
function help() {
  modal('Endless circuit', 'How to play', `
    <p class="tips"><b>Drag, tap a side or use ← →.</b> Blue gates add rabbits. Orange gates multiply your squad up to ${MAX}. Gate overflow speeds up your attacks.</p>
    <p class="tips"><b>Backup (Space)</b> brings five rabbits and one second of protection. Any recruits over ${MAX} ride on teammates’ shoulders and boost your fire rate for three seconds.</p>
    <p class="tips">Your squad fixes bugs automatically. Five in a row earn a beetle ride. Patch three padlock bugs for <b>CodeRabbit Secure</b>: a screen clear and three seconds of protection.</p>
    <p class="tips"><b>Rush (C)</b> costs six carrots. It breaks armor, stops orange bugs from splitting and protects you for three seconds. In a boss fight it saves one miss.</p>
    <p class="tips"><b>Catch parachute crates</b> for a refill, a heart or a shield. Helicopters drop diving bugs. Green leeches drain Backup on contact.</p>
    <p class="tips"><b>Dodge red strikes</b> or block with Backup or Rush for 250 points. Wide strikes cost a life even with recruits. Follow each boss’s cue: catch locks, hold green, escape red or slip through the gap. Each miss costs a life. Clear the final boss perfectly to restore one.</p>
    <p class="tips">Each chip gets harder. Play until you lose all three lives or end your run from Pause. <b>Daily run</b> changes at midnight UTC.</p>
    <p class="tips">We use a random ID on this browser to count visits and runs. Email is optional, private and separate from those counts.</p>`,
  [['Got it', () => dialog.close(), 'primary'], motionOption(help)])
}
$('info').onclick = help

function resume() {
  dialog.close()
  setMode('running')
  unlock()
}
function pause() {
  setMode('paused')
  modal(boardTitle(run.seed), 'Paused', `<p>${format(run.score)} points · Chip ${run.chip}</p>`,
    [['Resume', resume, 'primary'], ['Restart', retry], motionOption(pause),
      run.challenge || !run.score ? ['Main menu', home] : ['End run', finish]])
}
$('stop').onclick = pause
function close() {
  if (dialog.classList.contains('ranking') && mode === 'done') results()
  else if (mode === 'paused') resume()
  else if (mode === 'done') home()
  else dialog.close()
}
$('dismiss').onclick = close
dialog.oncancel = event => { event.preventDefault(); close() }

async function share() {
  const url = new URL(location.href)
  url.hash = `race.${run.seed}.${run.score}`
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Merge Rush', text: `Can you beat ${format(run.score)} on Merge Rush?`, url: url.href })
    } else {
      await navigator.clipboard.writeText(url.href)
      $('status').textContent = 'Challenge link copied'
    }
  } catch (error) {
    if (error.name !== 'AbortError') window.prompt('Copy this challenge link', url.href)
  }
}

function finish() {
  setMode('done')
  if (!run.cause) chime()
  if (run.challenge) {
    const at = run.challenge.at
    const gate = run.choices.find(g => g.tick === at)
    const fixed = gate ? !gate.shortfall : !run.losses.some(m => m.tick === at)
    modal('Five-second review', fixed ? 'Resolved!' : 'Try again', `
      <p>${fixed ? 'You cleared the challenge.' : gate ? 'Try the gate that grows your squad most.' : 'Move out of the red zone.'}</p>
      <p>Beat <b>${format(run.challenge.score)}</b> in a full run.</p>`,
    [['Full run', () => start(run.seed), 'primary'], ['Retry review', retry]])
    return
  }
  const key = run.seed
  profile.best[key] = {
    score: Math.max(run.score, previous?.score ?? 0),
    longest: Math.max(run.longest, previous?.longest ?? 0),
    at: run.longest >= (previous?.longest ?? 0) ? run.recordAt : previous.at
  }
  run.unlocked = []
  for (const [i, won] of [true, run.rode, run.perfect, run.peak === MAX, run.deliveries > 0, run.defeated >= 4].entries()) {
    if (won && !profile.scarves[i]) {
      run.unlocked.push(scarves[i].name)
      profile.scarves[i] = true
    }
  }
  save()
  results()
}

function results() {
  const { seed, score, cause, chip, posted, unlocked } = run
  const best = !previous || score > previous.score ? 'New personal best' : `Best ${format(previous.score)}`
  const target = invite?.seed === seed ? `${score > invite.score ? 'Beat' : score === invite.score ? 'Tied' : 'Target'} ${format(invite.score)}` : best
  modal(`${boardTitle(seed)} · Chip ${chip}`, `${format(score)} pts`, `
    <p>${cause} <b>${target}</b></p>
    <div class="stats"><div><strong>${run.hits}</strong><small>Bugs fixed</small></div>
      <div><strong>${run.peak}</strong><small>Peak squad</small></div>
      <div><strong>${run.defeated}</strong><small>Bosses</small></div>
      <div><strong>${run.collected}</strong><small>Carrots</small></div></div>
    ${unlocked.length ? `<small>New scarves: ${unlocked.join(', ')}</small>` : ''}
    ${posted ? '<strong id="rank"></strong>' : `
      <form id="post">
        <label for="name">Join the ${boardTitle(seed).toLowerCase()} leaderboard</label>
        <input id="name" autocomplete="nickname" aria-label="Player name" placeholder="Your name" required maxlength="16">
        <input id="email" type="email" autocomplete="off" aria-label="Email (optional)" aria-describedby="emailNote"
          placeholder="Email (optional)" maxlength="254" autocapitalize="none" spellcheck="false">
        <small id="emailNote">Leave an email if the creator may contact you about Merge Rush. It won’t appear on the leaderboard.</small>
        <button type="submit">Post score</button>
      </form>`}`,
  [['Run again', retry, 'primary'], ['Leaderboard', () => ranks(seed)], ['Challenge a friend', share], ['Main menu', home, 'link']])
  dialog.className = 'results'
  if (posted) {
    const place = posted.rank ? `#${posted.rank}` : 'Outside top 100'
    const label = posted.best.score > score ? 'Best: ' : ''
    text('rank', `${place} · ${posted.best.name} · ${label}${format(posted.best.score)}${posted.local ? ' · On this device' : ''}`)
  } else {
    $('name').value = profile.name || ''
    $('post').onsubmit = postScore
  }
}

async function postScore(e) {
  e.preventDefault()
  const name = playerName($('name').value)
  if (!name) {
    text('status', 'Start with a letter or number. Use letters, numbers, spaces, dots, - or _.')
    $('name').focus()
    return
  }
  const email = playerEmail($('email').value)
  if (email === null) {
    text('status', 'Enter a valid email or leave it blank.')
    $('email').focus()
    return
  }
  const game = run
  const form = e.currentTarget
  form.querySelector('button').disabled = true
  text('status', 'Checking your score…')
  try {
    game.posted = await leaderboard(game.seed, { name, ...(email && { email }), score: game.score, chip: game.chip, chips: recording(game) })
    profile.name = name
    save()
    if (game === run && mode === 'done' && !dialog.classList.contains('ranking')) {
      results()
      if (email && game.posted.local) text('status', 'Score saved locally. Email delivery could not be confirmed.')
    }
  } catch (error) {
    if (form.isConnected) text('status', error.message)
    form.querySelector('button').disabled = false
  }
}

async function ranks(seed) {
  const fromRun = mode === 'done'
  modal('Top 100', 'Leaderboard', `
    <div class="pair"><button id="endlessTab">Endless</button><button id="dailyTab">Daily</button></div>
    <div id="board">Loading scores…</div>`,
    [[fromRun ? 'Back to score' : 'Main menu', close]])
  dialog.className = 'ranking'
  for (const [id, key] of [['endlessTab', 42], ['dailyTab', dailySeed()]]) {
    $(id).setAttribute('aria-pressed', key === seed)
    $(id).onclick = () => ranks(key)
  }
  const board = $('board')
  try {
    const { rows, local } = await leaderboard(seed)
    if (!board.isConnected || !dialog.open) return
    board.textContent = rows.length ? '' : 'No scores yet. Post the first one!'
    rows.forEach(({ name, chip, score }, i) => {
      const row = document.createElement('div')
      for (const [tag, value] of [['b', i + 1], ['span', name], ['small', `Chip ${chip}`], ['strong', format(score)]]) {
        const cell = document.createElement(tag)
        cell.textContent = value
        row.append(cell)
      }
      row.classList.toggle('mine', name.toLowerCase() === profile.name?.toLowerCase())
      board.append(row)
    })
    text('status', [local && 'On this device', seed !== 42 && 'Resets at midnight UTC'].filter(Boolean).join(' · '))
  } catch (error) {
    board.textContent = error.message
  }
}
$('ranks').onclick = () => ranks(42)

function text(id, value) {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
function guidance(boss) {
  if (boss) {
    if (boss.next === boss.locks.length) return ''
    if (rushing(run) && !['Rotor Rex', 'Fork Bomb', 'Cache Kraken'].includes(boss.name)) return 'Lock save armed'
    if (boss.name === 'Glitchwing') return 'Follow the green lane'
    if (boss.name === 'Cache Kraken') {
      const held = boss.locks[boss.next].held
      return held === HOLD ? 'Lane secured!' : `Hold green · ${Math.floor(100 * held / HOLD)}%`
    }
    if (boss.name === 'Rotor Rex') return 'Dodge the drop zone'
    if (boss.name === 'Fork Bomb') return 'Slip through the gap'
    return boss.name === 'Kernel King' ? 'Avoid red crosses' : 'Catch green locks'
  }
  if (run.challenge && run.tick < run.challenge.at) return run.gates.some(g => g.tick === run.challenge.at) ? 'Pick the bigger squad' : 'Dodge the swarm'
  const targeted = run.warnings.find(m => Math.abs(m.x - run.x) < m.radius)
  if (targeted && !protectedTeam(run)) {
    if (targeted.heavy) return 'Dodge heavy strike!'
    return run.squad === 1 ? 'Dodge or lose a life' : 'Dodge red'
  }
  const gate = run.gates[run.nextGate]
  const option = gate?.options[gateSide(run.x)]
  if (option && gate.tick - run.tick < HZ * 1.4) {
    const after = countAfter(run.squad, option)
    return `Squad  ${run.squad} → ${Math.min(after, MAX)}${after > MAX ? ' + Boost' : ''}`
  }
  const drop = incomingDrop(run)
  if (drop) {
    const cargo = drop.kind === 'heart' ? (run.lives === 3 ? 'Shield' : 'Heart') : drop.kind === 'rush' ? 'Rush refill' : 'Backup refill'
    return drop.x < 0 ? `← ${cargo}` : `${cargo} →`
  }
  if (helicopter(run)) return 'Bug drop!'
  if (run.nextGate === 0) return run.chip > 1 ? 'Faster swarms' : 'Steer through a gate'
  if (rushing(run)) return 'Armor breaker'
  if (run.tick < run.secureEnd) return 'Shield active'
  if (mounted(run)) return `Bug ride  /  ${Math.ceil((run.rideEnd - run.tick) / HZ)}s`
  if (run.riders) return 'Piggyback boost'
  if (run.tick < run.overdrive) return 'Overdrive'
  return ''
}
function hud() {
  text('time', run.challenge ? `${Math.ceil((run.end - run.tick) / HZ)}s` : `Chip ${run.chip}`)
  text('score', format(run.score))
  text('squad', run.squad)
  text('formation', run.riders ? `+${run.riders} riding` : 'Squad')
  if ($('lives').dataset.count !== String(run.lives)) {
    $('lives').dataset.count = run.lives
    $('lives').setAttribute('aria-label', `${run.lives} lives`)
    Array.from($('lives').children).forEach((heart, i) => heart.classList.toggle('empty', i >= run.lives))
  }
  const boss = currentBoss(run)
  const app = $('app')
  if (boss && app.dataset.arena !== boss.arena) app.dataset.arena = boss.arena
  if (!boss && app.dataset.arena) delete app.dataset.arena
  $('boss').hidden = !boss
  if (boss) {
    text('enemy', boss.name)
    $('boss').style.opacity = Math.min(1, (run.tick - boss.start + 1) / 12, (boss.end - run.tick) / 24)
    if ($('armor').children.length !== boss.locks.length) {
      $('armor').replaceChildren(...boss.locks.map(() => document.createElement('i')))
    }
    for (let i = 0; i < boss.locks.length; i++) $('armor').children[i].classList.toggle('broken', i < boss.broken)
  }
  const guide = guidance(boss)
  text('stage', guide)
  $('stage').classList.toggle('danger', guide.startsWith('Dodge'))
  $('streak').hidden = !run.chain
  text('combo', `${run.chain} hit${run.chain === 1 ? '' : 's'}`)
  text('mult', `${multiplier(run.chain)}×`)
  const msg = run.events.find(e => e.type === 'chip') ??
    run.events.findLast(e => e.text && run.tick - e.tick < (e.type === 'secure' || e.type === 'life' ? 48 : 34))
  text('feedback', msg?.text ?? '')
  $('feedback').classList.toggle('sweep', msg?.type === 'secure')
  $('feedback').classList.toggle('hurt', msg?.type === 'hurt' || msg?.type === 'life' || msg?.type === 'drain')
  const active = !boss && run.tick < run.secureEnd
  $('hud').classList.toggle('secure', active)
  $('hud').classList.toggle('boosting', rushing(run))
  $('rush').disabled = run.carrots < CARROTS || rushing(run)
  text('carrots', rushing(run) ? `${Math.ceil((run.rushEnd - run.tick) / HZ)}s` : `${run.carrots}/${CARROTS}`)
  for (let i = 0; i < SECURE; i++) $('meter').children[i].classList.toggle('lit', active || i < run.patches)
  text('scanState', active ? `Shield ${Math.ceil((run.secureEnd - run.tick) / HZ)}s` : `${run.patches}/${SECURE} patched`)
  text('charge', `${run.hits} fixed`)
  const pct = Math.floor(100 * run.charge / CHARGE)
  $('backup').disabled = pct < 100
  $('backup').style.setProperty('--fill', `${pct}%`)
  text('percent', pct < 100 ? `${pct}%` : run.squad === MAX ? 'Stack' : `+${RECRUITS}`)
  const cue = abilityCue(run)
  for (const id of ['backup', 'rush']) {
    const button = $(id)
    if (cue?.id === id) {
      const action = touch.matches ? 'Tap' : button.getAttribute('aria-keyshortcuts')
      const label = `${action} · ${cue.reason}`
      if (button.dataset.cue !== label) button.dataset.cue = label
    } else if (button.hasAttribute('data-cue')) button.removeAttribute('data-cue')
  }
}

function update() {
  if (left || right) run.aim = clamp(run.aim + (Number(right) - Number(left)) * .177, -3, 3)
  playTick(run)
  soundtrack(run)
}
function frame(now) {
  scheduled = mode === 'running' ? requestAnimationFrame(frame) : 0
  if (mode === 'home' || !draw) return
  const delta = Math.max(0, now - lastFrame)
  lastFrame = now
  if (mode === 'running') {
    accumulator += delta * HZ / 1000
    if (accumulator < 1 && lastDraw) return
    while (accumulator >= 1 && run.tick < run.end && (!run.cause || run.challenge)) {
      update()
      accumulator--
    }
    $('progress').style.width = `${100 * (run.tick - run.start) / (run.end - run.start)}%`
    hud()
    if (run.challenge ? run.tick === run.end : run.cause) finish()
  } else if (lastDraw) return
  try {
    draw(run, profile.reduced, scarves[profile.scarf], previous?.at)
  } catch (error) {
    if (!draw.dispose) throw error
    console.warn('3D rendering stopped. Continuing this run on Canvas.', error)
    useCanvas()
  }
  lastDraw = now
}
window.addEventListener('resize', () => {
  lastDraw = 0
  if (mode !== 'home' && !scheduled) scheduled = requestAnimationFrame(frame)
})
function bindSteering() {
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    if (mode === 'home') play()
    if (mode !== 'running') return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, aim: run.aim, moved: false }
  }
  canvas.onpointermove = e => {
    if (!drag || !e.isPrimary) return
    const scale = 9 / Math.min(canvas.clientWidth, canvas.clientHeight * .78)
    if (Math.abs(e.clientX - drag.x) < 3 && !drag.moved) return
    run.aim = clamp(drag.aim + (e.clientX - drag.x) * scale, -3, 3)
    drag = { x: e.clientX, aim: run.aim, moved: true }
  }
  canvas.onpointerup = e => {
    if (!drag || drag.moved || !e.isPrimary) return
    const offset = e.clientX - canvas.clientWidth / 2
    run.aim = Math.abs(offset) < 12 ? 0 : Math.sign(offset) * 1.8
  }
  canvas.onlostpointercapture = () => { drag = null }
}
bindSteering()
window.addEventListener('keydown', e => {
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return
  if ((e.code === 'Space' || e.code === 'KeyC') && mode === 'running') {
    e.preventDefault()
    if (!e.repeat) (e.code === 'KeyC' ? requestRush : requestBackup)(run)
    return
  }
  if (e.key === 'Escape' && mode === 'running') pause()
  if (e.code === 'Space' && mode === 'home' && e.target === document.body) play()
  if (!['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) return
  e.preventDefault()
  if (mode === 'home') play()
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') left = true
  else right = true
})
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') left = false
  if (e.code === 'ArrowRight' || e.code === 'KeyD') right = false
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'running') pause()
})
window.addEventListener('blur', () => { left = right = false })
window.addEventListener('hashchange', () => { invite = invitation(); home() })
home()

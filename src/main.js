import { createView } from './view.js'
import {
  HZ, BOSS, RIDE, clamp, createRun, step, multiplier, mounted, charged, readReview, reviewLink
} from './game.js'
import { sound, unlock, chime, soundtrack } from './audio.js'

const $ = id => document.getElementById(id)
const canvas = $('world')
const dialog = $('dialog')
const format = n => n.toLocaleString('en-US')
const dailySeed = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
const scarves = [
  { name: 'Tangerine', color: 0xff5009, trim: 0xffcf61 },
  { name: 'Mint chip', color: 0x0aaf99, trim: 0xacedaf, goal: 'Ride a bug' },
  { name: 'Blue streak', color: 0x285eff, trim: 0x92f0ff, goal: 'Break all 3 locks' },
  { name: 'Gold rush', color: 0xffa709, trim: 0x6e235d, goal: 'Miss no rows' }
]
const profile = { best: {}, scarves: [true], scarf: 0, audio: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }
try { Object.assign(profile, JSON.parse(localStorage.getItem('merge-rush:v1'))) } catch { /* Private window */ }
function save() {
  try { localStorage.setItem('merge-rush:v1', JSON.stringify(profile)) } catch { /* Still playable in memory */ }
}

let draw
try { draw = createView(canvas) } catch (error) {
  $('error').hidden = false
  throw error
}
let mode, run, previous, message = '', messageEnd = 0
let invite = readReview(location.hash)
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

function setMode(value) {
  mode = value
  const home = value === 'home'
  $('app').classList.toggle('home', home)
  $('menu').hidden = $('info').hidden = !home
  $('stop').hidden = $('hud').hidden = home
  left = right = false
  drag = null
  lastFrame = performance.now()
  lastDraw = 0
  accumulator = 0
}

function home() {
  dialog.close()
  setMode('home')
  run = createRun(42)
  $('play').querySelector('span').textContent = invite ? 'Review jump' : 'Start run'
  $('invite').hidden = !invite
  if (invite) $('invite').textContent = `Review PR #${invite.seed} · Beat ${format(invite.score)}`
  $('instruction').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag left or right to steer' : 'Drag or use arrow keys to steer'
}

function start(seed = 42, challenge = null) {
  unlock()
  dialog.close()
  setMode('running')
  run = createRun(seed, challenge)
  previous = profile.best[seed]
  messageEnd = 0
  $('pr').textContent = challenge ? 'Review' : seed === 42 ? 'PR #42' : 'Daily PR'
  hud()
}
function play() { start(invite?.seed, invite) }
function retry() { start(run.seed, run.challenge) }
$('play').onclick = play
$('dailyRun').onclick = () => start(dailySeed())

function modal(kicker, heading, html, choices) {
  $('heading').textContent = heading
  $('kicker').textContent = kicker
  $('details').innerHTML = html
  $('status').textContent = ''
  $('options').replaceChildren()
  for (const [label, action, style] of choices) {
    const button = document.createElement('button')
    button.textContent = label
    button.className = style ?? ''
    button.onclick = action
    $('options').append(button)
  }
  if (!dialog.open) dialog.showModal()
  $('options').firstChild?.focus({ preventScroll: true })
}

function wardrobe() {
  modal('Locker', 'Scarves', 'Earn new colours by playing full runs.', scarves.map((scarf, i) => [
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
    save()
    render()
  }]
}
function help() {
  modal('30 seconds · One thumb', 'How to play', `
    <p class="tips"><b>Drag anywhere</b> or use ← →. The rabbit stomps automatically. Line up the green ring with a bug.</p>
    <p class="tips"><b>Beetles: 100.</b> Red Criticals: 300. Every five hits boosts your multiplier, up to 4×. A miss resets the chain.</p>
    <p class="tips"><b>Chain five before 20s</b> to ride a giant beetle for five seconds. Your chain is safe while riding.</p>
    <p class="tips">Crack all three boss locks for <b>+2,000</b>. The orange diamond marks your best chain. Daily PR changes at midnight UTC.</p>`,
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
  modal('Review paused', 'Paused', `<p>${format(run.score)} points · ${Math.ceil((run.end - run.tick) / HZ)}s left</p>`,
    [['Resume', resume, 'primary'], ['Restart', retry], motionOption(pause), ['Main menu', home]])
}
$('stop').onclick = pause
function close() {
  if (mode === 'paused') resume()
  else if (mode === 'done') home()
  else dialog.close()
}
$('dismiss').onclick = close
dialog.oncancel = event => { event.preventDefault(); close() }

async function share() {
  const url = new URL(location.href)
  url.hash = reviewLink(run)
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Merge Rush', text: `Review my run · ${format(run.score)} pts`, url: url.href })
    } else {
      await navigator.clipboard.writeText(url.href)
      $('status').textContent = 'Challenge link copied'
    }
  } catch (error) {
    if (error.name !== 'AbortError') window.prompt('Copy this review link', url.href)
  }
}

function advice() {
  if (!run.rideEnd && run.misses.some(m => m.before === 4 && run.rows[m.row].tick <= BOSS - RIDE)) {
    return 'One more hit at the fork for a ride.'
  }
  if (run.locks === 2) return 'One more lock for the 2,000-point bonus.'
  if (run.misses.length) return `Try the ${run.rows[run.misses[0].row].tick / HZ}s jump again.`
  return 'Clean run! Chase more red Criticals for 3× the points.'
}

function finish() {
  setMode('done')
  chime()
  if (run.challenge) {
    const fixed = !run.misses.some(m => m.row === run.challenge.row)
    modal('Five-second review', fixed ? 'Resolved!' : 'Try again', `
      <p>${fixed ? 'You landed the jump.' : 'Follow the landing ring to the target.'}</p>
      <p>Beat <b>${format(run.challenge.score)}</b> on the same 30-second course.</p>`,
    [['Full run', () => start(run.seed), 'primary'], ['Retry jump', retry]])
    return
  }
  const diff = run.score - (previous?.score ?? 0)
  const key = run.seed
  profile.best[key] = {
    score: Math.max(run.score, previous?.score ?? 0),
    longest: Math.max(run.longest, previous?.longest ?? 0),
    row: run.longest >= (previous?.longest ?? 0) ? run.recordRow : previous.row
  }
  const unlocked = []
  for (const [i, won] of [true, !!run.rideEnd, run.locks === 3, !run.misses.length].entries()) {
    if (won && !profile.scarves[i]) {
      unlocked.push(scarves[i].name)
      profile.scarves[i] = true
    }
  }
  save()
  const comparison = previous ? `${diff >= 0 ? '+' : ''}${format(diff)} vs. previous best` : 'First run'
  const friend = invite?.seed === key ? `<p>Friend: ${format(invite.score)} · ${run.score > invite.score ? 'You won!' : run.score === invite.score ? 'Tied' : 'Catch their score'}</p>` : ''
  const poem = run.misses.length
    ? `You squashed ${run.hits}. You missed ${run.misses.length}.<br>The one in prod remembers you.`
    : 'The build is green, the bugs are few.<br>Even prod is proud of you.'
  modal(`PR #${key} · ${run.locks === 3 ? 'Perfect merge' : 'Merged'}`, `${format(run.score)} pts`, `
    <div>${comparison}</div>${friend}
    <div class="stats"><div><strong>${run.hits}</strong><small>Fixed</small></div><div><strong>${run.longest}</strong><small>Best chain</small></div><div><strong>${run.locks}/3</strong><small>Locks</small></div></div>
    <p>${poem}</p><p><b>${advice()}</b></p>
    ${unlocked.length ? `<p>Scarves unlocked: ${unlocked.join(', ')}</p>` : ''}`,
  [['Run again', retry, 'primary'], ['Request review', share], ['Main menu', home]])
}

function hud() {
  const boss = run.tick >= BOSS
  const ride = mounted(run)
  const time = Math.ceil((run.end - run.tick) / HZ)
  $('time').textContent = `0:${String(time).padStart(2, '0')}`
  $('score').textContent = format(run.score)
  const reviewed = run.challenge && run.rows[run.challenge.row].tick <= run.tick
  $('stage').textContent = run.challenge ? (reviewed ? 'Review' : 'Hit a blue ring') : boss ? 'Legacy Code' : run.tick < HZ * 10 ? 'fix: typo' : '847 files changed'
  $('streak').hidden = !run.chain
  $('combo').textContent = `${run.chain} HIT`
  $('mult').textContent = `${multiplier(run.chain)}× multiplier`
  $('feedback').textContent = run.tick < messageEnd ? message : ''
  const available = !run.rideEnd && run.tick < BOSS - RIDE
  $('power').hidden = !available && !ride && !boss && !run.challenge
  $('charge').textContent = run.challenge ? (reviewed ? 'Jump reviewed' : 'Race the blue ghost')
    : boss ? `Boss locks · ${run.locks}/3`
    : ride ? `It's not a bug, it's a feature! · ${Math.ceil((run.rideEnd - run.tick) / HZ)}s`
    : charged(run) ? 'Hit the gold wings to ride!' : `Bug ride · ${Math.min(run.chain, 5)}/5`
  const segments = ride ? Math.ceil((run.rideEnd - run.tick) / HZ) : boss ? run.locks : run.chain
  $('meter').hidden = !!run.challenge
  Array.from($('meter').children).forEach((segment, i) => {
    segment.hidden = boss && i >= 3
    segment.classList.toggle('on', i < segments)
  })
}

function update() {
  if (left || right) run.aim = clamp(run.aim + (Number(right) - Number(left)) * .102, -2.5, 2.5)
  const hit = step(run)
  soundtrack(run, hit)
  if (hit) {
    message = hit.ride ? 'Bug ride!' : hit.target ? `+${format(hit.points)}` : mounted(run) ? 'Protected' : 'Miss'
    if (hit.row.id === run.challenge?.row) message = hit.target ? 'Resolved!' : 'Missed it'
    messageEnd = run.tick + 23
  }
  const clockTick = (run.end - run.tick) % HZ === 0
  const rideTick = run.rideEnd && run.tick <= run.rideEnd && (run.rideEnd - run.tick) % HZ === 0
  if (hit || run.tick === messageEnd || clockTick || rideTick || run.tick === BOSS) hud()
}
function frame(now) {
  requestAnimationFrame(frame)
  const delta = Math.max(0, now - lastFrame)
  lastFrame = now
  if (mode === 'running') {
    accumulator += delta * HZ / 1000
    if (accumulator < 1 && lastDraw) return
    while (accumulator >= 1 && run.tick < run.end) {
      update()
      accumulator--
    }
    $('progress').style.width = `${100 * (run.end - run.tick) / (run.end - run.start)}%`
    if (run.tick === run.end) finish()
  } else if (lastDraw && (mode !== 'home' || now - lastDraw < 1000 / 30)) return
  draw(run, mode === 'home' ? now / 1000 : run.tick / HZ, mode === 'home', profile.reduced, scarves[profile.scarf], previous?.row)
  lastDraw = now
}
window.addEventListener('resize', () => { lastDraw = 0 })
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return
  if (mode === 'home') play()
  if (mode !== 'running') return
  canvas.setPointerCapture(e.pointerId)
  drag = { x: e.clientX, aim: run.aim }
}
canvas.onpointermove = e => {
  if (!drag || !e.isPrimary) return
  const scale = 6.5 / Math.min(canvas.clientWidth, canvas.clientHeight * .75)
  run.aim = clamp(drag.aim + (e.clientX - drag.x) * scale, -2.5, 2.5)
  drag = { x: e.clientX, aim: run.aim }
}
canvas.onlostpointercapture = () => { drag = null }
window.addEventListener('keydown', e => {
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return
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
window.addEventListener('hashchange', () => { invite = readReview(location.hash); home() })
home()
requestAnimationFrame(frame)

// Random, first-party browser ID. Names, scores and emails never travel here.
function id() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
}

const tab = id()
let visitor = id()
try {
  const saved = localStorage.getItem('merge-rush:visitor')
  if (/^[a-f0-9]{32}$/.test(saved)) visitor = saved
  else localStorage.setItem('merge-rush:visitor', visitor)
} catch { /* Private browsing can limit measurement to a single tab. */ }

let state, timer, game, seq = 0, away = false
function heartbeat(hidden = document.hidden) {
  clearTimeout(timer)
  if (hidden && away) return
  away = hidden
  const data = { visitor, tab, seq: ++seq, state: hidden ? 'away' : state }
  if (data.state === 'running') Object.assign(data, game)
  fetch('/api/activity', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data), keepalive: true, credentials: 'omit'
  }).catch(() => {}) // Offline play must not depend on analytics.
  if (!hidden) timer = setTimeout(heartbeat, 20000)
}

export function presence(mode, newRun) {
  state = mode
  if (newRun) game = { run: id(), daily: newRun.seed !== 42 }
  heartbeat()
}

document.addEventListener('visibilitychange', () => heartbeat())
window.addEventListener('pagehide', () => heartbeat(true))
window.addEventListener('pageshow', event => { if (event.persisted) heartbeat() })

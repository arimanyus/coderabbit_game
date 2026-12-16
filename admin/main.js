const $ = id => document.getElementById(id)
const numbers = new Intl.NumberFormat('en-US')
const date = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
let password = '', days = [], selected, page = 0, request = 0, timer

async function get(path, method = 'GET') {
  const response = await fetch(`/api/admin/${path}`, {
    method, headers: { Authorization: `Bearer ${password}` }, cache: 'no-store',
    signal: AbortSignal.timeout(8000)
  })
  if (response.status === 204) return
  if (!response.headers.get('Content-Type')?.includes('application/json')) throw new Error('Start the game server to view the dashboard.')
  const data = await response.json()
  if (!response.ok) {
    if (response.status === 401 && $('login').hidden) location.reload()
    throw new Error(data.error)
  }
  return data
}

function display(id, value) {
  $(id).textContent = numbers.format(value)
}

function selectDay(day) {
  selected = day
  const row = days.find(d => d.day === day) ?? days.at(-1)
  $('selected').textContent = date.format(row.day * 86400000) + (row === days.at(-1) ? ' · Today' : '')
  display('new', row.newcomers)
  display('returning', row.players - row.newcomers)
  display('endless', row.runs - row.daily)
  display('daily', row.daily)
  display('posts', row.posts)
  for (const [i, bar] of Array.from($('chart').children).entries()) {
    bar.setAttribute('aria-pressed', days[i] === row)
  }
}

function overview(data) {
  for (const key of ['online', 'playing', 'visitors', 'players', 'weekly', 'monthly', 'runs', 'contacts']) {
    display(key, data[key])
  }
  $('average').textContent = data.players ? (data.runs / data.players).toFixed(1) : '—'
  display('today', data.days.at(-1).players)
  display('verified', data.posts)
  days = data.days
  const peak = Math.max(1, ...days.map(d => d.players))
  days.forEach(({ day, players, newcomers }, i) => {
    let bar = $('chart').children[i]
    if (!bar) {
      bar = document.createElement('button')
      bar.innerHTML = '<strong></strong><i></i><small></small>'
      bar.onclick = () => selectDay(days[i].day)
      $('chart').append(bar)
    }
    const label = date.format(day * 86400000)
    bar.setAttribute('aria-label', `${label}: ${players} players, ${newcomers} new`)
    bar.querySelector('strong').textContent = numbers.format(players)
    bar.querySelector('small').textContent = label
    bar.style.setProperty('--bar', `${players / peak * 72}%`)
    bar.style.setProperty('--new', `${newcomers / (players || 1) * 100}%`)
  })
  selectDay(selected)
  $('status').textContent = `Live · ${new Date(data.time).toISOString().slice(11, 19)} UTC`
}

function contacts(data) {
  display('contacts', data.total)
  $('list').replaceChildren()
  if (!data.rows.length) $('list').textContent = 'No contacts on this page.'
  for (const row of data.rows) {
    const li = document.createElement('li')
    for (const value of [row.name, row.email, `${numbers.format(row.score)} pts`, new Date(row.submitted).toISOString().slice(0, 10)]) {
      const cell = document.createElement('span')
      cell.textContent = value
      li.append(cell)
    }
    const remove = document.createElement('button')
    remove.textContent = 'Remove'
    remove.onclick = async () => {
      if (!confirm(`Remove ${row.email} from private contacts? Their public score will stay.`)) return
      remove.disabled = true
      try {
        await get(`contacts?id=${row.id}`, 'DELETE')
        if (data.rows.length === 1 && page) page--
        refresh()
      } catch (error) {
        remove.disabled = false
        $('error').textContent = error.message
      }
    }
    li.append(remove)
    $('list').append(li)
  }
  $('page').textContent = `Page ${page + 1}`
  $('prev').disabled = !page
  $('next').disabled = !data.more
  $('status').textContent = 'Private'
}

async function refresh() {
  clearTimeout(timer)
  const current = ++request
  const live = $('private').hidden
  if (!live) $('prev').disabled = $('next').disabled = true
  $('error').textContent = ''
  try {
    const data = await get(live ? 'summary' : `contacts?page=${page}`)
    if (request !== current) return
    if (live) overview(data)
    else contacts(data)
    $('panel').hidden = $('logout').hidden = false
    $('login').hidden = true
  } catch (error) {
    if (current !== request) return
    $('error').textContent = error.message
    $('status').textContent = 'Disconnected'
    if (!$('login').hidden) password = ''
  } finally {
    if (current === request && password && live && !document.hidden) timer = setTimeout(refresh, 5000)
  }
}

$('login').onsubmit = async event => {
  event.preventDefault()
  password = $('password').value
  $('password').value = ''
  const submit = $('login').querySelector('button')
  submit.disabled = true
  await refresh()
  submit.disabled = false
}
function switchTab(live) {
  $('overviewTab').setAttribute('aria-pressed', live)
  $('contactsTab').setAttribute('aria-pressed', !live)
  $('overview').hidden = !live
  $('private').hidden = live
  $('list').replaceChildren()
  $('status').textContent = 'Loading…'
  page = 0
  refresh()
}
$('overviewTab').onclick = () => switchTab(true)
$('contactsTab').onclick = () => switchTab(false)
$('refresh').onclick = refresh
$('prev').onclick = () => { page--; refresh() }
$('next').onclick = () => { page++; refresh() }
$('logout').onclick = () => location.reload()
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer)
  else if (password && $('private').hidden) refresh()
})
window.addEventListener('pagehide', () => {
  request++
  password = ''
  clearTimeout(timer)
  $('list').replaceChildren()
  $('panel').hidden = $('logout').hidden = true
  $('login').hidden = false
})

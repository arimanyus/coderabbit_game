import Database from 'better-sqlite3'

const dayMs = 86400000
const liveMs = 45000
const validId = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
const states = new Set(['home', 'running', 'paused', 'done', 'away'])

// Durable counts are per random browser ID, not per display name. Tabs, page
// state and heartbeat timestamps stay in memory. Contacts have no browser ID.
export function activity(file, now = Date.now) {
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.exec(`
    CREATE TABLE IF NOT EXISTS visitors (
      id TEXT PRIMARY KEY, firstPlay INTEGER, lastPlay INTEGER
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS lastPlay ON visitors(lastPlay);
    CREATE TABLE IF NOT EXISTS playing (
      day INTEGER, visitor TEXT, PRIMARY KEY(day, visitor)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS starts (id TEXT PRIMARY KEY, day INTEGER) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS totals (
      day INTEGER PRIMARY KEY, runs INTEGER DEFAULT 0, daily INTEGER DEFAULT 0, posts INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL, score INTEGER NOT NULL, submitted INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS submitted ON contacts(submitted DESC);
  `)
  const tabs = new Map()
  const visit = db.prepare('INSERT OR IGNORE INTO visitors(id) VALUES (?)')
  const play = db.prepare('UPDATE visitors SET firstPlay = coalesce(firstPlay, ?), lastPlay = ? WHERE id = ?')
  const active = db.prepare('INSERT OR IGNORE INTO playing VALUES (?, ?)')
  const start = db.prepare('INSERT OR IGNORE INTO starts VALUES (?, ?)')
  const run = db.prepare(`INSERT INTO totals(day,runs,daily) VALUES (?,1,?)
    ON CONFLICT(day) DO UPDATE SET runs=runs+1, daily=daily+excluded.daily`)
  const update = db.transaction((data, day) => {
    visit.run(data.visitor)
    if (data.state !== 'running') return
    if (active.run(day, data.visitor).changes) play.run(day, day, data.visitor)
    if (start.run(data.run, day).changes) run.run(day, Number(data.daily))
  })
  const post = db.prepare(`INSERT INTO totals(day,posts) VALUES (?,1)
    ON CONFLICT(day) DO UPDATE SET posts=posts+1`)
  const contact = db.prepare(`INSERT INTO contacts(email,name,score,submitted) VALUES (?,?,?,?)
    ON CONFLICT(email) DO UPDATE SET name=excluded.name, score=excluded.score, submitted=excluded.submitted`)
  const posted = db.transaction(({ name, score }, email) => {
    const time = now()
    post.run(Math.floor(time / dayMs))
    if (email) contact.run(email, name, score, time)
  })

  let lastSweep = 0, lastDay
  function sweep(time) {
    if (time - lastSweep < 15000) return
    lastSweep = time
    for (const [key, tab] of tabs) if (time - tab.time > liveMs) tabs.delete(key)
    const day = Math.floor(time / dayMs)
    if (lastDay !== day) {
      db.prepare('DELETE FROM playing WHERE day < ?').run(day - 29)
      db.prepare('DELETE FROM starts WHERE day < ?').run(day - 1)
      lastDay = day
    }
  }
  function heartbeat(data) {
    if (!validId(data?.visitor) || !validId(data.tab) || !states.has(data.state) ||
        !Number.isSafeInteger(data.seq) || data.seq < 1 ||
        (data.state === 'running' && (!validId(data.run) || typeof data.daily !== 'boolean'))) return false
    const time = now()
    sweep(time)
    const day = Math.floor(time / dayMs)
    const id = data.visitor + data.tab
    const prev = tabs.get(id)
    if (prev && prev.seq >= data.seq) return true
    const game = data.state === 'running' ? data.run : null
    // No disk writes for ordinary heartbeats, including while paused.
    if (data.state !== 'away' && (!prev || prev.day !== day || prev.state === 'away' || (game && game !== prev.game))) {
      update(data, day)
    }
    tabs.set(id, { visitor: data.visitor, seq: data.seq, state: data.state, game, day, time })
    return true
  }

  const audience = db.prepare(`SELECT count(*) visitors, count(firstPlay) players,
    count(*) FILTER (WHERE lastPlay >= ?) weekly, count(*) FILTER (WHERE lastPlay >= ?) monthly FROM visitors`)
  const overall = db.prepare(`SELECT coalesce(sum(runs),0) runs, coalesce(sum(posts),0) posts,
    (SELECT count(*) FROM contacts) contacts FROM totals`)
  const recent = db.prepare(`SELECT day, count(*) players, sum(firstPlay = day) newcomers
    FROM playing JOIN visitors ON visitor=id WHERE day >= ? GROUP BY day`)
  const counts = db.prepare('SELECT day, runs, daily, posts FROM totals WHERE day >= ?')
  function summary() {
    const time = now()
    sweep(time)
    const online = new Set(), playing = new Set()
    for (const tab of tabs.values()) {
      if (time - tab.time > liveMs || tab.state === 'away') continue
      online.add(tab.visitor)
      if (tab.game) playing.add(tab.visitor)
    }
    const today = Math.floor(time / dayMs)
    const from = today - 13
    const days = Array.from({ length: 14 }, (_, i) => ({
      day: from + i, players: 0, newcomers: 0, runs: 0, daily: 0, posts: 0
    }))
    for (const row of [...recent.all(from), ...counts.all(from)]) Object.assign(days[row.day - from], row)
    return {
      time, online: online.size, playing: playing.size, days,
      ...audience.get(today - 6, today - 29), ...overall.get()
    }
  }
  const list = db.prepare('SELECT * FROM contacts ORDER BY submitted DESC, id DESC LIMIT 26 OFFSET ?')
  const totalContacts = db.prepare('SELECT count(*) FROM contacts').pluck()
  function contacts(page) {
    const rows = list.all(page * 25)
    return { rows: rows.slice(0, 25), total: totalContacts.get(), more: rows.length > 25 }
  }
  const remove = db.prepare('DELETE FROM contacts WHERE id = ?')
  return { heartbeat, posted, summary, contacts, remove: id => remove.run(id), close: () => db.close() }
}

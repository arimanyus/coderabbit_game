import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { activity } from '../server/activity.js'
import { scores } from '../server/scores.js'
import { createRun, playTick, recording } from '../src/game.js'
import { playerEmail } from '../src/scores.js'

const first = { visitor: '1'.repeat(32), tab: '2'.repeat(32), seq: 1, state: 'home' }
const playing = { ...first, state: 'running', seq: 2, run: '3'.repeat(32), daily: true }
const day = 86400000

test('visible browsers, runs and playing counts deduplicate tabs, retries and resumes', t => {
  let time = 100 * day
  const db = activity(':memory:', () => time)
  t.after(db.close)
  assert.equal(db.heartbeat({ ...first, visitor: 'email@example.org' }), false)
  db.heartbeat(first)
  db.heartbeat({ ...first, tab: '4'.repeat(32) })
  assert.equal(db.summary().online, 1)
  assert.equal(db.summary().players, 0)
  db.heartbeat(playing)
  db.heartbeat({ ...first, seq: 3, state: 'paused' })
  db.heartbeat(playing)
  assert.equal(db.summary().playing, 0)
  db.heartbeat({ ...playing, seq: 4 })
  assert.equal(db.summary().playing, 1)
  assert.equal(db.summary().runs, 1)
  assert.equal(db.summary().days.at(-1).daily, 1)
  db.heartbeat({ ...first, seq: 5, state: 'away' })
  assert.equal(db.summary().playing, 0)
  assert.equal(db.summary().online, 1)
  time += 45001
  assert.equal(db.summary().online, 0)
  assert.equal(db.summary().players, 1)
})

test('daily and returning counts roll over in UTC without double-counting a midnight run', t => {
  let time = 101 * day - 10000
  const db = activity(':memory:', () => time)
  t.after(db.close)
  db.heartbeat(playing)
  time += 20000
  db.heartbeat({ ...playing, seq: 3 })
  db.heartbeat({ ...playing, seq: 4, run: '4'.repeat(32), daily: false })
  const data = db.summary()
  assert.equal(data.runs, 2)
  assert.equal(data.days.at(-1).runs, 1)
  assert.equal(data.days.at(-1).newcomers, 0)
  assert.equal(data.days.at(-2).newcomers, 1)
  assert.equal(data.weekly, 1)
  time += 7 * day
  assert.equal(db.summary().weekly, 0)
  assert.equal(db.summary().monthly, 1)
  time += 23 * day
  assert.equal(db.summary().monthly, 0)
  assert.equal(db.summary().players, 1)
})

test('email is optional; malformed contact details are rejected', () => {
  assert.equal(playerEmail(), '')
  assert.equal(playerEmail('   '), '')
  assert.equal(playerEmail(' sky+test@example.org '), 'sky+test@example.org')
  for (const bad of ['no-domain', 'x@', '..@example.com', 'x@y..com', 'x@x.com\nfoo', 'x'.repeat(250) + '@x.com', 1, null]) {
    assert.equal(playerEmail(bad), null)
  }
})

test('only verified posts can save private contacts; admin access is required even after restart', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'merge-rush-'))
  const file = join(dir, 'scores.json')
  const password = randomBytes(24).toString('hex')
  const headers = { authorization: `Bearer ${password}` }
  let server
  async function listen(key) {
    if (server) await new Promise(resolve => server.close(resolve))
    const api = scores(file, key)
    server = createServer(api).once('close', api.close)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return `http://127.0.0.1:${server.address().port}/api/`
  }
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    rmSync(dir, { recursive: true, force: true })
  })
  let url = await listen('')
  assert.equal((await fetch(url + 'admin/summary')).status, 503)
  url = await listen(password)
  const admin = path => fetch(url + 'admin/' + path, { headers }).then(r => r.json())
  const post = (path, data) => fetch(url + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  })
  assert.equal((await fetch(url + 'admin/contacts')).status, 401)
  assert.equal((await post('activity', playing)).status, 204)
  const run = createRun(42)
  for (let i = 0; i < 120; i++) playTick(run)
  const entry = { name: 'Sky', score: run.score, chips: recording(run) }
  const email = 'sky@example.org'
  const path = 'scores?seed=42'
  assert.equal((await post(path, { ...entry, email: 'bad' })).status, 400)
  assert.equal((await post(path, { ...entry, email, score: 1 })).status, 400)
  assert.equal((await post(path, entry)).status, 200)
  assert.equal((await admin('summary')).contacts, 0)
  for (const value of [email, email.toUpperCase()]) {
    const res = await post(path, { ...entry, email: value })
    assert.equal(res.status, 200)
    assert.doesNotMatch(await res.text(), /email|example/i)
  }
  assert.doesNotMatch(readFileSync(file, 'utf8'), /email|example/i)
  url = await listen(password)
  const summary = await admin('summary')
  assert.equal(summary.online, 0)
  assert.equal(summary.players, 1)
  assert.equal(summary.contacts, 1)
  assert.equal(summary.posts, 3)
  assert.doesNotMatch(JSON.stringify(summary), /example/)
  assert.doesNotMatch(await (await fetch(url + path)).text(), /email|example/i)
  const { rows } = await admin('contacts')
  assert.equal(rows[0].email, email)
  assert.equal(rows[0].name, 'Sky')
  const target = url + 'admin/contacts?id=' + rows[0].id
  assert.equal((await fetch(target, { method: 'DELETE' })).status, 401)
  assert.equal((await fetch(target, { method: 'DELETE', headers })).status, 204)
  assert.equal((await admin('summary')).contacts, 0)
})

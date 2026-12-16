import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRun, playTick, recording } from '../src/game.js'
import { dailySeed, playerName, rankScores } from '../src/scores.js'
import { scores } from '../server/scores.js'

test('each name keeps its best score; ties keep the earlier rank', () => {
  assert.equal(playerName('  李   Mei  '), '李 Mei')
  assert.equal(playerName(''), '')
  assert.equal(playerName('a'.repeat(17)), '')
  const a = { name: 'Sky', score: 40, chip: 1 }
  const b = { name: 'Lux', score: 40, chip: 1 }
  const first = rankScores([a], b)
  assert.equal(first.rank, 2)
  const lower = rankScores(first.rows, { ...a, name: 'sky', score: 10 })
  assert.deepEqual(lower.rows, [a, b])
  assert.equal(lower.best.score, 40)
  const higher = rankScores(lower.rows, { ...b, score: 50 })
  assert.equal(higher.rank, 1)
  assert.equal(higher.rows.length, 2)
})

test('recompute submitted scores and keep separate boards after server restart', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'merge-rush-'))
  const servers = []
  t.after(async () => {
    await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))))
    rmSync(dir, { recursive: true, force: true })
  })
  async function start() {
    const api = scores(join(dir, 'scores.json'))
    const server = createServer(api).once('close', api.close)
    servers.push(server)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return `http://127.0.0.1:${server.address().port}/api/scores?seed=`
  }
  const url = await start()
  const run = createRun(42)
  for (let i = 0; i < 120; i++) playTick(run)
  const entry = { name: 'Sky', score: run.score, chips: recording(run) }
  const post = data => fetch(url + 42, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  })
  assert.equal((await post({ ...entry, score: run.score + 1 })).status, 400)
  assert.equal((await post({ ...entry, name: ' ' })).status, 400)
  assert.equal((await post(entry)).status, 200)
  const fresh = await start()
  const { rows } = await (await fetch(fresh + 42)).json()
  assert.deepEqual(rows, [{ name: 'Sky', score: run.score, chip: 1 }])
  assert.deepEqual(await (await fetch(fresh + dailySeed())).json(), { rows: [] })
})

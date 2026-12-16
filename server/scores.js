import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createHash, timingSafeEqual } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { scoreRecording } from '../src/game.js'
import { dailySeed, playerEmail, playerName, rankScores } from '../src/scores.js'
import { activity } from './activity.js'

const digest = value => createHash('sha256').update(value).digest()
const routes = new Set(['/api/scores', '/api/activity', '/api/admin/summary', '/api/admin/contacts'])

// Single-process store. Set SCORE_FILE to a persistent volume on a hosted server.
export function scores(file = process.env.SCORE_FILE || join(homedir(), '.merge-rush', 'scores.json'),
  password = process.env.ADMIN_PASSWORD) {
  const admin = password?.length >= 16 ? digest(`Bearer ${password}`) : null
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const stats = activity(`${file}.private.sqlite`)
  const boards = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  async function api(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname
    if (!routes.has(path)) return next()
    function send(code, data) {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    try {
      if (path.startsWith('/api/admin/')) {
        if (!admin) return send(503, { error: 'Set ADMIN_PASSWORD (at least 16 characters) on the server.' })
        if (!timingSafeEqual(admin, digest(req.headers.authorization || ''))) {
          return send(401, { error: 'Enter the admin password.' })
        }
        if (path === '/api/admin/contacts') {
          if (req.method === 'DELETE') {
            const id = Number(url.searchParams.get('id'))
            if (!Number.isSafeInteger(id) || id < 1) return send(400, { error: 'Invalid contact.' })
            stats.remove(id)
            return send(204)
          }
          const page = Number(url.searchParams.get('page'))
          if (!Number.isSafeInteger(page) || page < 0 || page > 1000000) return send(400, { error: 'Invalid page.' })
          if (req.method === 'GET') return send(200, stats.contacts(page))
        } else if (req.method === 'GET') return send(200, stats.summary())
        return send(405, { error: 'Unsupported method.' })
      }

      const seed = Number(url.searchParams.get('seed'))
      const keep = [42, dailySeed(), dailySeed(Date.now() - 86400000)]
      const presence = path === '/api/activity'
      if (!presence) {
        if (!keep.includes(seed)) return send(400, { error: 'This daily board has closed.' })
        if (req.method === 'GET') return send(200, { rows: boards[seed] ?? [] })
      }
      if (req.method !== 'POST') return send(405, { error: 'Expected POST.' })
      if (req.headers['content-type'] !== 'application/json') return send(415, { error: 'Expected JSON.' })
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > (presence ? 512 : 240000)) return send(413, { error: 'Request too long.' })
      }
      const data = JSON.parse(body)
      if (presence) return stats.heartbeat(data) ? send(204) : send(400, { error: 'Invalid activity.' })
      const name = playerName(data?.name)
      if (!name) return send(400, { error: 'Enter a name of 1–16 characters.' })
      const email = playerEmail(data.email)
      if (email === null) return send(400, { error: 'Enter a valid email or leave it blank.' })
      const verified = scoreRecording(seed, data.chips)
      if (!verified?.score || verified.score !== data.score) return send(400, { error: 'Could not verify this run.' })

      // Never merge the submission into a public row or persist the recording.
      const entry = { name, score: verified.score, chip: verified.chip }
      const rows = boards[seed] ?? []
      const result = rankScores(rows, entry)
      if (result.best === entry && result.rank) {
        for (const key of Object.keys(boards)) if (!keep.includes(+key)) delete boards[key]
        writeFileSync(`${file}.tmp`, JSON.stringify({ ...boards, [seed]: result.rows }))
        renameSync(`${file}.tmp`, file)
        boards[seed] = result.rows
      }
      stats.posted(entry, email)
      send(200, result)
    } catch (error) {
      if (error instanceof SyntaxError) return send(400, { error: 'Invalid JSON.' })
      send(503, { error: 'Service unavailable. Please try again.' })
    }
  }
  api.close = stats.close
  return api
}

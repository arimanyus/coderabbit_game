import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import sirv from 'sirv'
import { scores } from './scores.js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const api = scores()
const assets = sirv('dist', {
  etag: true, brotli: true,
  setHeaders(res, path) {
    if (path.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  }
})
const port = Number(process.env.PORT || 3000)
createServer((req, res) => api(req, res, () => assets(req, res)))
  .once('close', api.close)
  .listen(port, process.env.LISTEN_HOST, () => console.log(`Merge Rush: http://localhost:${port}`))

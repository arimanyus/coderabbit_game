import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'

process.env.TEST_ADMIN_PASSWORD ||= randomBytes(24).toString('hex')

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:5183',
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined)
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5183 --strictPort',
    url: 'http://127.0.0.1:5183',
    env: { SCORE_FILE: 'test-results/scores.json', ADMIN_PASSWORD: process.env.TEST_ADMIN_PASSWORD }
  }
})

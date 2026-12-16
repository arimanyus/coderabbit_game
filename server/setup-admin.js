import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

try {
  writeFileSync('.env.local', `ADMIN_PASSWORD=${randomBytes(24).toString('hex')}\n`, { flag: 'wx', mode: 0o600 })
  console.log('Admin password created in .env.local. Restart the server and open /admin/.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('.env.local already exists. Keep it and set ADMIN_PASSWORD there if needed.')
}

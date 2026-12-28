import { appendFileSync, chmodSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

// Local development only. Never print credentials or overwrite existing settings.
const file = '.env.local'
if (existsSync(file)) process.loadEnvFile(file)
if (existsSync('.env')) process.loadEnvFile('.env')
const defaults = {
  PAYLOAD_SECRET: randomBytes(48).toString('hex'),
  ADMIN_EMAIL: 'organizer@postquest.local',
  ADMIN_PASSWORD: randomBytes(24).toString('base64url'),
}
const missing = Object.entries(defaults).filter(([key]) => !process.env[key])
if (missing.length) {
  appendFileSync(file, '\n' + missing.map(([k, v]) => k + '=' + v).join('\n') + '\n', {
    mode: 0o600,
  })
  chmodSync(file, 0o600)
  console.log(
    'Local settings saved in .env.local. Use ADMIN_EMAIL and ADMIN_PASSWORD to sign in at /admin.',
  )
}

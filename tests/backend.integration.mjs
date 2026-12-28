import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import sharp from 'sharp'

test('standalone production backend with disposable SQLite and uploads', async (t) => {
  assert.ok(existsSync('.next/BUILD_ID'), 'Run pnpm build first')
  const cwd = mkdtempSync(join(tmpdir(), 'postquest-test-'))
  let shutdown
  t.after(async () => {
    await shutdown?.()
    rmSync(cwd, { recursive: true, force: true })
  })
  for (const file of [
    'package.json',
    'tsconfig.json',
    'next.config.ts',
    'src',
    'public',
    '.next',
  ]) {
    cpSync(file, join(cwd, file), {
      recursive: true,
      filter: (name) => !['dev', 'cache'].includes(basename(name)),
    })
  }
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const { port } = listener.address()
  await new Promise((done) => listener.close(done))
  const site = 'http://127.0.0.1:' + port
  const env = {
    PATH: process.env.PATH,
    HOME: cwd,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    POSTQUEST_DATA_DIR: join(cwd, 'data'),
    PAYLOAD_SECRET: randomBytes(32).toString('hex'),
    ADMIN_EMAIL: 'organizer@example.invalid',
    ADMIN_PASSWORD: randomBytes(24).toString('hex'),
    NEXT_PUBLIC_SITE_URL: site,
    PORT: String(port),
  }
  const request = (route, options) =>
    fetch(site + route, { ...options, signal: AbortSignal.timeout(15000) })
  async function start() {
    execFileSync(process.execPath, ['node_modules/payload/bin.js', 'migrate'], { cwd, env })
    const server = spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1'],
      {
        env,
        cwd,
        stdio: ['ignore', 'ignore', 'inherit'],
      },
    )
    const stopped = once(server, 'exit')
    const stop = async () => {
      if (server.exitCode === null && !server.killed) server.kill()
      await stopped
    }
    shutdown = stop
    for (let i = 0; i < 100; i++) {
      const response = await request('/api/globals/season').catch(() => null)
      if (response) {
        assert.equal(response.status, 200)
        return stop
      }
      if (server.exitCode !== null) break
      await sleep(100)
    }
    assert.fail('Standalone app did not start')
  }
  const stop = await start()
  const post = (route, data, headers = {}, method = 'POST') =>
    request(route, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    })
  for (const route of ['/api/admins', '/api/funnel-events']) {
    assert.equal((await request(route)).status, 403)
  }
  for (const route of ['/api/cards', '/api/teams', '/api/funnel-events', '/api/globals/season']) {
    assert.equal((await post(route, {})).status, 403)
  }
  const login = await post('/api/admins/login', {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  })
  assert.ok(login.ok)
  const auth = { Authorization: 'JWT ' + (await login.json()).token }
  const schedule = await post('/api/globals/season', { name: 'Local test', packs: [] }, auth)
  assert.ok(schedule.ok)
  const team = await post('/api/teams', { name: 'Local builders', slug: 'local-builders' }, auth)
  assert.ok(team.ok)
  const image = new FormData()
  const jpeg = await sharp({
    create: { width: 920, height: 520, channels: 3, background: '#266655' },
  })
    .jpeg()
    .toBuffer()
  image.set('file', new Blob([jpeg], { type: 'image/jpeg' }), 'test.jpg')
  image.set('_payload', JSON.stringify({ alt: 'Test screenshot' }))
  const upload = await request('/api/card-art', { method: 'POST', headers: auth, body: image })
  assert.ok(upload.ok)
  const art = (await upload.json()).doc
  const card = await post(
    '/api/cards',
    {
      slug: 'local-card',
      story: 'We improved the demo.',
      quest: 'demo',
      team: (await team.json()).doc.id,
      art: art.id,
    },
    auth,
  )
  assert.ok(card.ok)
  const { id, slug } = (await card.json()).doc
  const link = '/card/' + slug
  assert.equal((await request(link)).status, 200)
  assert.equal((await request('/team/local-builders')).status, 200)
  const tool = async (name, slug) => {
    const response = await post('/cowork', {
      jsonrpc: '2.0', method: 'tools/call', id: 1, params: { name, arguments: { slug } },
    })
    return (await response.json()).result
  }
  const defaults = JSON.parse((await tool('get_pack_schedule')).content[0].text)
  assert.equal(defaults.packs.length, 8)
  assert.ok(defaults.packs.every((pack) => pack.open && pack.task && pack.moment))
  const progress = JSON.parse((await tool('get_team_progress', 'local-builders')).content[0].text)
  assert.equal(progress.total, 1)
  assert.equal(progress.missing.length, 7)
  assert.equal(progress.recent[0].slug, slug)
  const published = JSON.parse((await tool('get_public_card', slug)).content[0].text)
  assert.equal(published.story, 'We improved the demo.')
  assert.deepEqual(Object.keys(published).sort(), ['detail','handle','quest','question','source','story','test','url'])
  assert.equal((await tool('get_public_card', 'missing')).isError, true)
  assert.equal(await tool('delete_card', slug), undefined)
  assert.equal((await post('/cowork', {}, { Origin: 'https://example.invalid' })).status, 403)
  assert.equal((await post('/workshop', {})).status, 403)
  const edit = await post(
    '/api/cards/' + id,
    { story: 'We improved the demo again.' },
    auth,
    'PATCH',
  )
  assert.ok(edit.ok)
  assert.equal((await edit.json()).doc.slug, slug)
  assert.match(await (await request(link)).text(), /improved the demo again/)
  await stop()
  await start()
  assert.equal((await (await request('/api/globals/season')).json()).name, 'Local test')
  assert.deepEqual(Buffer.from(await (await request(art.url)).arrayBuffer()), jpeg)
  const preview = await request(link + '/preview')
  assert.equal(preview.status, 200)
  const { width, height } = await sharp(Buffer.from(await preview.arrayBuffer())).metadata()
  assert.deepEqual([width, height], [1200, 630])
})

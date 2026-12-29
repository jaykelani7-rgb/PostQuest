// Publishes sample cards to a disposable local database only. This suite uses live Sarvam credits.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  sharp = require('sharp'),
  jsQR = require('jsqr'),
  fs = require('node:fs')
const { fixtures, screen } = require('./pack-fixtures.cjs')
const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3139')
const out = process.env.PACK_OUTPUT || 'artifacts/pack-lab'
const cache = '.cache/pack-lab'
const delay = (n) => new Promise((r) => setTimeout(r, n))
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first().click()
const field = (p, n) => p.locator('.studio-form .field textarea').nth(n)
async function ai(p, name) {
  const [r] = await Promise.all([
    p.waitForResponse((r) => r.url() === base.origin + '/sarvam', { timeout: 49000 }),
    btn(p, name),
  ])
  const body = await r.json()
  assert.equal(r.status(), 200, name + ' ' + r.status() + ' ' + (body.error || ''))
  assert.ok(body.kind)
  return body
}
async function save(p, name, path) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), btn(p, name)])
  await d.saveAs(path)
  return sharp(path, { animated: true }).metadata()
}
async function tap(p, selector, x, y) {
  const el = p.locator(selector)
  await el.scrollIntoViewIfNeeded()
  const r = await el.boundingBox()
  await el.click({ position: { x: r.width * x, y: r.height * y } })
}
async function qr(path, embedded) {
  const img = sharp(path)
  if (embedded) img.extract({ left: 860, top: 1130, width: 220, height: 220 })
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data
}
async function run() {
  assert.equal(base.hostname, '127.0.0.1')
  assert.equal(process.env.PUBLISH_TEST_CARD, '1')
  assert.equal(process.env.LIVE_SARVAM, '1')
  for (const d of [out, cache]) fs.mkdirSync(d, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const state = cache + '/browser.json'
  const start = Number(process.env.START_PACK || 1) - 1
  const ctx = await browser.newContext({
    viewport: { width: 1360, height: 925 },
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write'],
    ...(start ? { storageState: state } : {}),
  })
  const p = await ctx.newPage(),
    v = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    }),
    mock = await browser.newPage({ viewport: { width: 920, height: 520 } })
  const errors = []
  for (const page of [p, v]) {
    page.setDefaultTimeout(12500)
    page.on('pageerror', (err) => errors.push(err.message))
  }
  let step = 'fixtures',
    i = start
  const pathFor = (j) => out + '/' + (j + 1) + '-' + fixtures[j][0].toLowerCase().replace(' ', '-')
  try {
    for (let j = 0; j < 8; j++) {
      for (const after of [false, true]) {
        await mock.setContent(screen(j, after))
        await mock.screenshot({ path: pathFor(j) + (after ? '-after.png' : '-before.png') })
      }
    }
    await mock.close()
    for (; i < 8; i++) {
      const [title, , , action, , , story, detail, question] = fixtures[i],
        file = pathFor(i)
      const check = { pack: title }
      function mark(label) {
        step = label
        console.log(i + 1, title, label)
      }
      mark('open')
      await p.goto(base.href)
      await p.waitForSelector('.team-panel input')
      await p.locator('.pack-tile').nth(i).click()
      await field(p, 0).fill(story)
      await field(p, 1).fill(detail)
      await p.locator('.studio-form input[maxlength="110"]').fill(question)
      await p.locator('.studio-form input[maxlength="28"]').fill('Daybreak Lab')
      mark('writing')
      for (const [label, kind] of [
        ['Polish', 'text'],
        ['Review', 'review'],
        ['Coach me', 'coach'],
      ]) {
        const r = await ai(p, label)
        assert.equal(r.kind, kind)
        check[label] = r.focus || r.kind
        await btn(p, 'Dismiss suggestion')
      }
      mark('screenshots')
      await p.locator('.shot-drop input').setInputFiles(file + '-after.png')
      check.description = (await ai(p, 'Draft from screenshot')).text
      await btn(p, 'Dismiss suggestion')
      await p.getByLabel('Before screenshot').setInputFiles(file + '-before.png')
      check.change = (await ai(p, 'Describe changes')).text
      await btn(p, 'Dismiss suggestion')
      await p.getByRole('slider').press('ArrowLeft')
      assert.equal(await p.getByRole('slider').inputValue(), '49')
      await btn(p, 'Add a first-click playtest')
      await p
        .getByPlaceholder('Where would you apply a coupon?')
        .fill('Where would you select “' + action + '”?')
      await tap(p, '.pt-edit', 0.22, 0.87)
      await btn(p, 'Seal pack')
      await btn(p, 'Tear it for me')
      mark('sharing')
      await p.getByRole('switch').click()
      assert.match(
        await p.locator('.post-field textarea').inputValue(),
        /@SarvamAI @SarvamForDevs #SarvamYearEndHackathon/,
      )
      await btn(p, 'Copy post')
      await p.locator('.sv-toggle').click()
      const tr = await ai(p, 'Translate')
      assert.match(tr.text, /\p{Script=Devanagari}/u)
      await btn(p, 'Use Hindi caption')
      assert.match(await p.locator('.post-field textarea').inputValue(), /@SarvamAI/)
      const audio = await ai(p, 'Read aloud')
      assert.ok(audio.mp3)
      await p.locator('.sv-caption audio').evaluate((a) => a.play())
      await p.waitForFunction(() => document.querySelector('.sv-caption audio').currentTime > 0)
      await btn(p, 'Restore previous caption')
      assert.equal((await save(p, 'Download card', file + '-card.png')).width, 1080)
      assert.equal((await save(p, 'Save reveal GIF', file + '-reveal.gif')).pages, 13)
      await btn(p, 'Create card link')
      const link = await p.locator('.card-link-row input').inputValue()
      assert.ok(link.startsWith(base.origin + '/card/'))
      await save(p, 'Download card', cache + '/linked.png')
      assert.equal(await qr(cache + '/linked.png', true), link)
      await save(p, 'Save QR', cache + '/qr.png')
      assert.equal(await qr(cache + '/qr.png'), link)
      mark('public page')
      await v.goto(link)
      await v.locator('.pt-click').waitFor()
      const og = await v.request.get(link + '/preview')
      assert.equal(og.status(), 200)
      const bytes = await og.body()
      assert.equal((await sharp(bytes).metadata()).width, 1200)
      fs.writeFileSync(file + '-social.png', bytes)
      await v.getByRole('slider').press('ArrowRight')
      assert.equal(await v.getByRole('slider').inputValue(), '51')
      await v.getByLabel('Roman script').check()
      const roman = await ai(v, 'Translate')
      assert.doesNotMatch(roman.text, /\p{Script=Devanagari}/u)
      await btn(v, 'Original')
      assert.ok(await v.locator('body').evaluate((e) => e.scrollWidth <= e.clientWidth))
      mark('audio feedback')
      await tap(v, '.pt-click', i % 2 ? 0.8 : 0.22, i % 2 ? 0.44 : 0.87)
      const speech = await v.request.post(base.origin + '/sarvam', {
        headers: { 'X-PostQuest': 'studio', Origin: base.origin },
        multipart: {
          tool: 'speak',
          language: 'hi-IN',
          text: i % 2 ? 'मैंने पहले नक्शे पर बटन ढूंढा।' : 'मुझे नीचे बटन आसानी से दिख गया।',
        },
      })
      assert.equal(speech.status(), 200)
      await btn(v, 'Voice feedback')
      await v.locator('.sv-voice input').setInputFiles({
        name: 'sample.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.from((await speech.json()).mp3, 'base64'),
      })
      const note = await ai(v, 'Clean up · Dictate')
      assert.ok(note.text)
      await btn(v, 'Use transcript')
      const english = await ai(v, 'To English · Saaras')
      assert.ok(english.text)
      await btn(v, 'Use English translation')
      await btn(v, 'Submit feedback')
      await v.getByText(/Your feedback is saved/).waitFor()
      await v.reload()
      await v.getByText(/Your feedback is saved/).waitFor()
      await ctx.storageState({ path: state })
      fs.chmodSync(state, 0o600)
      mark('heatmap')
      await p.goto(link)
      await p.locator('.pt-metrics').waitFor()
      check.score = await p.locator('.pt-metrics b').nth(1).innerText()
      assert.equal(check.score, i % 2 ? '0%' : '100%')
      await btn(p, 'Clicks')
      assert.equal(await p.locator('.pt-dot').count(), 1)
      await btn(p, 'Heatmap')
      await btn(p, 'Summarize feedback')
      await p.locator('.pt-analysis > div:not(.sv-heading)').waitFor({ timeout: 45000 })
      check.summary = await p.locator('.pt-analysis > div:not(.sv-heading)').innerText()
      assert.ok(check.summary.includes(i % 2 ? '0 on target, 1 missed' : '1 on target, 0 missed'))
      mark('community fix')
      await p.locator('.pt-fix summary').click()
      await p
        .locator('.pt-fix textarea')
        .fill('We brought the ' + action + ' action back into the test to check its placement.')
      await p.locator('.pt-fix input[type=file]').setInputFiles(file + '-after.png')
      await tap(p, '.pt-edit', 0.22, 0.87)
      await btn(p, 'Publish Community Fix')
      const fix = await p
        .getByText(/Try the updated version/)
        .first()
        .getAttribute('href')
      await v.goto(base.origin + fix)
      await v.locator('.pt-click').waitFor()
      assert.match(await v.title(), /Community Fix/)
      await v.locator('.pt-click').press('Enter')
      await btn(v, 'Submit feedback')
      await v.getByText(/Your feedback is saved/).waitFor()
      assert.deepEqual(errors, [])
      await ctx.storageState({ path: state })
      fs.writeFileSync(file + '.json', JSON.stringify(check, null, 2))
      mark('PASS')
    }
    await p.goto(base.href)
    await p.waitForSelector('.pocket .season-card')
    assert.equal((await p.locator('.pocket-hit').count()) >= 8, true)
    await btn(p, 'See your Season card')
    await save(p, 'Download card', out + '/season.png')
    console.log('PASS full season')
  } catch (e) {
    await Promise.all([
      p.screenshot({ path: cache + '/author.png' }),
      v.screenshot({ path: cache + '/visitor.png' }),
    ])
    console.error(
      'Failure',
      i + 1,
      step,
      e.message.slice(0, 580),
      e.stack
        .split('\n')
        .filter((l) => l.includes('.cjs:'))
        .slice(-3),
    )
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})

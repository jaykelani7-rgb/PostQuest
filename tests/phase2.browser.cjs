// Run only against an isolated database. Creates a first-click study and a linked Community Fix.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const sharp = require('sharp')
const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3139')
const live = process.env.LIVE_SARVAM === '1'
const sample = async (updated) => ({
  name: 'checkout.png',
  mimeType: 'image/png',
  buffer: await sharp(
    Buffer.from(`<svg width="920" height="520" xmlns="http://www.w3.org/2000/svg">
  <rect width="920" height="520" fill="#fff"/><rect width="920" height="88" fill="#18383d"/>
  <text x="46" y="58" fill="#ffde76" font-size="34" font-weight="bold">Supper Club</text>
  <text x="46" y="162" font-size="36" fill="#18383d">Your basket</text>
  <text x="46" y="238" font-size="25" fill="#18383d">2 × Masala dosa</text>
  <text x="46" y="288" font-size="25" fill="#18383d">1 × Filter coffee</text>
  <rect x="${updated ? 80 : 565}" y="${updated ? 342 : 197}" width="280" height="105" rx="15" fill="${updated ? '#ed7833' : '#e9eaea'}"/>
  <text x="${updated ? 115 : 600}" y="${updated ? 405 : 260}" font-size="29">Apply coupon</text>
  <rect x="545" y="348" width="315" height="100" rx="16" fill="#18383d"/>
  <text x="610" y="407" font-size="29" fill="white">Pay now</text>
  </svg>`),
  )
    .png()
    .toBuffer(),
})
test(
  'builder, two testers, private heatmap, voice and Community Fix',
  { skip: process.env.PUBLISH_TEST_CARD !== '1' },
  async (t) => {
    assert.equal(base.hostname, '127.0.0.1')
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    t.after(() => browser.close())
    const errors = []
    const create = async (mobile = false) => {
      const p = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 950 },
        reducedMotion: 'reduce',
        hasTouch: mobile,
        isMobile: mobile,
      })
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('response', (r) => {
        if (r.status() >= 500) t.diagnostic(r.url().slice(0, 90) + ' ' + r.status())
      })
      return p
    }
    const author = await create(),
      one = await create(true),
      two = await create()
    const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
    const click = (p, name) => button(p, name).click()
    const shoot = async (p, file, selector = '.pt-live') => {
      if (process.env.PQ_PREVIEW)
        await p.locator(selector).screenshot({
          style: '.league-header{visibility:hidden!important}',
          path: process.env.PQ_PREVIEW + file + '.png',
        })
    }
    const frame = async (p, selector) => {
      const el = p.locator(selector)
      await el.scrollIntoViewIfNeeded()
      const { x, y, width, height } = await el.boundingBox()
      return (a, b) => [x + a * width, y + b * height]
    }
    const task = 'Where would you apply a coupon?'
    await author.goto(base.href)
    await author.waitForSelector('.team-panel input')
    await author.locator('.mat-actions .tomato').click()
    await author
      .locator('.studio-form .field textarea')
      .first()
      .fill('We built a checkout for a local dosa shop. Can you find the discount?')
    await author.locator('.shot-drop input').setInputFiles(await sample(false))
    await click(author, 'Add a first-click playtest')
    assert.ok(await button(author, 'Seal pack').isDisabled())
    await author.getByPlaceholder('Where would you apply a coupon?').fill(task)
    const start = await frame(author, '.pt-edit')
    await author.mouse.move(...start(0.6, 0.37))
    await author.mouse.down()
    await author.mouse.move(...start(0.93, 0.59), { steps: 6 })
    await author.mouse.up()
    await author.locator('.pt-outline').waitFor()
    await shoot(author, 'setup', '.pt-panel')
    await click(author, 'Seal pack')
    await click(author, 'Tear it for me')
    await click(author, 'Create card link')
    const link = await author
      .locator('.card-link-row input')
      .inputValue({ timeout: 8000 })
      .catch(async (e) => {
        t.diagnostic(await author.locator('.share-status').innerText())
        throw e
      })
    assert.ok(link.startsWith(base.origin + '/card/'))
    await author.goto(link)
    await author.locator('.pt-metrics').waitFor()
    assert.equal(await author.locator('.pt-fix').count(), 0)
    const publicRecord = await (
      await one.request.get(base.origin + '/api/cards?where[slug][equals]=' + link.split('/').pop())
    ).json()
    assert.equal(publicRecord.docs.length, 1)
    assert.doesNotMatch(JSON.stringify(publicRecord), /"owner"|"target"|"recap"|"visitor"/)
    await one.goto(link)
    await one.locator('.pt-click').waitFor()
    assert.equal(await one.locator('.pt-outline').count(), 0)
    const phone = await frame(one, '.pt-click')
    await one.touchscreen.tap(...phone(0.75, 0.49))
    await one.locator('.pt-pin').waitFor()
    assert.ok(await one.locator('.pt-click').isDisabled())
    if (live) {
      const speech = await one.request.post(base.origin + '/sarvam', {
        headers: { 'X-PostQuest': 'studio', Origin: base.origin },
        multipart: { tool: 'speak', language: 'hi-IN', text: 'मुझे कूपन का बटन आसानी से मिला।' },
      })
      assert.equal(speech.status(), 200)
      await click(one, 'Voice feedback')
      await one.locator('.sv-voice input').setInputFiles({
        name: 'feedback.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.from((await speech.json()).mp3, 'base64'),
      })
      const ai = async (name) => {
        const [r] = await Promise.all([
          one.waitForResponse((r) => r.url() === base.origin + '/sarvam', { timeout: 40000 }),
          click(one, name),
        ])
        assert.equal(r.status(), 200)
        t.diagnostic(name + ' HTTP ' + r.status())
        return (await r.json()).text
      }
      const transcript = await ai('Clean up · Dictate')
      assert.match(transcript, /\p{Script=Devanagari}/u)
      await click(one, 'Use transcript')
      assert.equal(await one.getByLabel('Feedback note').inputValue(), transcript)
      const mayura = await ai('Add English translation')
      await click(one, 'Use English translation')
      assert.equal(
        await one.getByLabel('English translation', { exact: true }).inputValue(),
        mayura,
      )
      const english = await ai('To English · Saaras')
      await click(one, 'Use English translation')
      assert.equal(
        await one.getByLabel('English translation', { exact: true }).inputValue(),
        english,
      )
    } else await one.getByLabel('Feedback note').fill('The button was easy to find.')
    await shoot(one, 'phone')
    await click(one, 'Submit feedback')
    await one.getByText(/Your feedback is saved/).waitFor()
    await one.reload()
    await one.getByText(/Your feedback is saved/).waitFor()
    assert.ok(await one.locator('body').evaluate((e) => e.scrollWidth <= e.clientWidth))
    await two.goto(link)
    const second = await frame(two, '.pt-click')
    await two.mouse.click(...second(0.21, 0.75))
    const privateNote = 'I expected a coupon beneath the basket.'
    await two.getByLabel('Feedback note').fill(privateNote)
    await click(two, 'Submit feedback')
    await two.getByText(/Your feedback is saved/).waitFor()
    // An unrelated creator identity must never unlock someone else's private dashboard.
    await two.evaluate(() => localStorage.setItem('postquest:creator', 'a'.repeat(64)))
    await two.reload()
    await two.getByText(/Your feedback is saved/).waitFor()
    assert.equal(await two.locator('.pt-metrics,.pt-notes,.pt-outline').count(), 0)
    const anonymous = await two.request.get(link)
    assert.ok(!(await anonymous.text()).includes(privateNote))
    await click(author, 'Refresh')
    await author.locator('.pt-fix').waitFor()
    assert.deepEqual(await author.locator('.pt-metrics b').allTextContents(), ['2', '50%', '1'])
    assert.ok(
      await author
        .locator('.pt-frame canvas')
        .evaluate((c) => c.getContext('2d').getImageData(690, 255, 1, 1).data[3] > 0),
    )
    await click(author, 'Clicks')
    assert.equal(await author.locator('.pt-dot').count(), 2)
    assert.equal(await author.locator('.pt-hit').count(), 1)
    await click(author, 'Heatmap')
    await author.locator('.pt-notes summary').click()
    assert.ok((await author.locator('.pt-notes').innerText()).includes(privateNote))
    await author.locator('.pt-notes button').first().click()
    assert.equal(await author.locator('.pt-pin').count(), 1)
    if (live) {
      await click(author, 'Summarize feedback')
      await author.locator('.pt-analysis > div:not(.sv-heading)').waitFor({ timeout: 40000 })
      assert.ok((await author.locator('.pt-analysis').innerText()).length > 45)
      t.diagnostic('Sarvam summary rendered')
    }
    await shoot(author, 'results')
    await author.setViewportSize({ width: 375, height: 812 })
    assert.ok(await author.locator('body').evaluate((e) => e.scrollWidth <= e.clientWidth))
    await author.setViewportSize({ width: 1360, height: 950 })
    await author.reload()
    await author.locator('.pt-metrics').waitFor()
    if (live) assert.equal(await button(author, 'Summarize feedback').count(), 0)
    await author.locator('.pt-fix summary').click()
    await author
      .locator('.pt-fix textarea')
      .fill('We moved Apply coupon below the basket and highlighted it in orange.')
    await author.locator('.pt-fix input[type=file]').setInputFiles(await sample(true))
    const fix = await frame(author, '.pt-edit')
    await author.mouse.click(...fix(0.23, 0.76))
    await click(author, 'Publish Community Fix')
    const updated = await author
      .getByText(/Try the updated version/)
      .first()
      .getAttribute('href')
    assert.ok(updated.startsWith('/card/'))
    await one.reload()
    await one
      .getByText(/Try the updated version/)
      .first()
      .waitFor()
    assert.ok(!(await one.content()).includes(privateNote))
    await one.goto(base.origin + updated)
    await one.locator('.pt-click').waitFor()
    assert.match(await one.title(), /Community Fix/)
    assert.match(await one.locator('main').innerText(), /2 first clicks · 1 missed/)
    assert.equal(await one.locator('.comparison').count(), 1)
    await one.locator('.pt-click').press('Enter')
    await click(one, 'Submit feedback')
    await one.getByText(/Your feedback is saved/).waitFor()
    await author.goto(base.href)
    assert.equal(await author.locator('.pt-shelf a').first().getAttribute('href'), updated)
    await author.locator('.pt-shelf a').first().click()
    await author.locator('.pt-metrics').waitFor()
    assert.equal(await author.locator('.pt-metrics b').first().innerText(), '1')
    const [png] = await Promise.all([
      author.waitForEvent('download'),
      author.getByText('Save social image').click(),
    ])
    const { width, height } = await sharp(await png.path()).metadata()
    assert.deepEqual([width, height], [1200, 630])
    await author.bringToFront()
    await author.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await click(author, 'Copy update post')
    const copied = await author.evaluate(() => navigator.clipboard.readText())
    assert.ok(copied.includes(updated.split('#')[0]))
    assert.ok(!copied.includes(privateNote))
    await shoot(author, 'fix')
    assert.deepEqual(errors, [])
  },
)

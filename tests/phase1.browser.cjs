// Opt in on a disposable local database. This publishes a sample card to that instance.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const jsQR = require('jsqr')
const sharp = require('sharp')

async function readQR(image) {
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data
}

async function sample(background, text) {
  const svg = `<svg width="920" height="520" xmlns="http://www.w3.org/2000/svg"><rect width="920" height="520" fill="${background}"/><text x="340" y="250" font-size="50" fill="white">${text}</text></svg>`
  return {
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: await sharp(Buffer.from(svg)).png().toBuffer(),
  }
}

test(
  'Phase 1 studio, downloads and public card',
  { skip: process.env.PUBLISH_TEST_CARD !== '1' },
  async (t) => {
    const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3139')
    assert.equal(base.hostname, '127.0.0.1')
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    t.after(() => browser.close())
    const page = await browser.newPage({
      viewport: { width: 1366, height: 900 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
    async function live(name) {
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url() === base.origin + '/sarvam', { timeout: 65000 }),
        click(name),
      ])
      const data = await response.json()
      assert.equal(response.status(), 200, name + ' ' + (data.error || ''))
      t.diagnostic(name + ' returned ' + data.kind)
      return data
    }
    async function download(name) {
      const [file] = await Promise.all([page.waitForEvent('download'), click(name)])
      return file.path()
    }
    async function open() {
      await page.goto(base.href)
      await page.waitForSelector('.team-panel input')
      await page.locator('.mat-actions .tomato').click()
    }
    await open()
    await page
      .locator('.studio-form .field textarea')
      .first()
      .fill('We built a map of 3 libraries to help students find seats.')
    await page.locator('.shot-drop input').setInputFiles(await sample('#2550bb', '3 libraries'))
    await page.getByLabel('Before screenshot').setInputFiles(await sample('#c03a30', '1 library'))
    await page.getByRole('slider').waitFor()
    await open()
    await page.getByRole('slider').waitFor()
    if (process.env.LIVE_SARVAM === '1') {
      const coach = await live('Coach me')
      assert.equal(Object.keys(coach.scores).length, 6)
      if (coach.focus !== 'Privacy') {
        await page.getByLabel('Answer your coach').fill('One library wasn’t enough.')
        await click('Replace follow-up')
        await click('Undo replacement')
      } else await click('Dismiss suggestion')
      await live('Describe changes')
      await page.getByLabel('Suggested answer').waitFor()
      await click('Dismiss suggestion')
    }
    await page.locator('.measured-change summary').click()
    for (const [i, value] of ['Libraries', '1', '3'].entries())
      await page.locator('.measured-change input').nth(i).fill(value)
    await click('Add to follow-up')
    await page.locator('.studio-form input[maxlength="110"]').fill('What would you like to see?')
    await click('Seal pack')
    await click('Tear it for me')
    const caption = page.locator('.post-field textarea'),
      initial = await caption.inputValue()
    assert.match(initial, /Libraries 1 → 3/)
    const toggle = page.getByRole('switch')
    await toggle.click()
    assert.match(await caption.inputValue(), /@SarvamAI @SarvamForDevs #SarvamYearEndHackathon/)
    await toggle.click()
    assert.equal(await caption.inputValue(), initial)
    await toggle.click()
    await page.locator('.event-log summary').click()
    await page.getByLabel('Published post URL').fill('https://example.org/post/1')
    await click('Save post')
    await page.getByLabel('Submitted', { exact: true }).check()
    await toggle.click()
    await toggle.click()
    await page.locator('.event-log summary').click()
    assert.ok(await page.getByLabel('Submitted', { exact: true }).isChecked())
    await page.locator('.event-log summary').click()
    await click('Create card link')
    const link = await page.locator('.card-link-row input').inputValue()
    assert.ok(link.startsWith(base.origin + '/card/'))
    assert.equal(await readQR(sharp(await download('Save QR'))), link)
    const png = sharp(await download('Download card'))
    assert.equal(await readQR(png.extract({ left: 860, top: 1130, width: 220, height: 220 })), link)
    const gif = await download('Save reveal GIF')
    assert.equal((await sharp(gif, { animated: true }).metadata()).pages, 13)
    await page.setViewportSize({ width: 390, height: 844 })
    assert.ok(await page.locator('dialog').evaluate((e) => e.clientWidth >= e.scrollWidth))
    const saved = await caption.inputValue()
    await page.reload()
    await page.locator('#binder .pocket-hit').first().click()
    assert.equal(await caption.inputValue(), saved)
    assert.equal(await toggle.getAttribute('aria-checked'), 'true')
    assert.equal(await page.locator('.card-link-row input').inputValue(), link)
    await page.locator('.event-log summary').click()
    assert.ok(await page.getByLabel('Submitted', { exact: true }).isChecked())
    await page.goto(link)
    await page.getByRole('slider').press('ArrowRight')
    assert.equal(await page.getByRole('slider').inputValue(), '51')
    const og = await page.locator('meta[property="og:image"]').first().getAttribute('content')
    assert.equal(og, link + '/preview')
    const preview = await page.request.get(og)
    assert.equal(preview.status(), 200)
    const { width, height } = await sharp(await preview.body()).metadata()
    assert.deepEqual([width, height], [1200, 630])
    assert.equal(await readQR(sharp(await download('Save QR'))), link)
    assert.ok(await page.locator('body').evaluate((e) => e.clientWidth >= e.scrollWidth))
    if (process.env.LIVE_SARVAM === '1') {
      const native = await live('Translate')
      assert.match(native.text, /\p{Script=Devanagari}/u)
      await live('Read aloud')
      await page.locator('audio').evaluate((e) => e.play())
      await page.waitForFunction(() => document.querySelector('audio').currentTime > 0)
      await page.getByLabel('Roman script').check()
      const roman = await live('Translate')
      assert.doesNotMatch(roman.text, /\p{Script=Devanagari}/u)
      await click('Original')
    }
    assert.deepEqual(errors, [])
  },
)

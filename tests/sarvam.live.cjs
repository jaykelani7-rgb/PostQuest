// Opt-in live checks. These buttons send sample data and consume Sarvam credits.
// See docs/sarvam.md. No provider key is needed by the browser process.
const { chromium } = require('playwright')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { stat } = require('node:fs/promises')

test(
  'seven live studio tools in a mobile browser',
  { skip: process.env.LIVE_SARVAM !== '1' },
  async (t) => {
    const base = new URL(process.env.POSTQUEST_URL || 'http://127.0.0.1:3128')
    assert.equal(base.hostname, '127.0.0.1')
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    })
    t.after(() => browser.close())
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      hasTouch: true,
      isMobile: true,
      permissions: ['microphone'],
    })
    page.setDefaultTimeout(10000)
    const errors = []
    const calls = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => {
      if (request.url() === base.origin + '/sarvam') calls.push(request.method())
    })
    const click = (name) =>
      page.getByRole('dialog').getByRole('button', { name, exact: true }).first().click()
    async function live(label, kind) {
      const start = Date.now()
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url() === base.origin + '/sarvam', { timeout: 40000 }),
        click(label),
      ])
      const data = await response.json()
      assert.equal(
        response.status(),
        200,
        label + ' HTTP ' + response.status() + ' ' + (data.error || ''),
      )
      assert.match(response.headers()['cache-control'], /no-store/)
      assert.equal(data.kind, kind)
      if (kind === 'text') assert.ok(data.text.trim())
      t.diagnostic(label + ' HTTP 200 in ' + (Date.now() - start) + 'ms')
      return data
    }
    await page.goto(base.href)
    await page.waitForSelector('.team-panel input')
    await page.evaluate(() => document.fonts.ready)
    const screen = await page.screenshot({ type: 'jpeg', quality: 85 })
    await page.locator('.mat-actions .tomato').click()
    const story = page.locator('.studio-form .field textarea').first()
    const suggested = page.getByLabel('Suggested answer')
    const sample = 'We built a map of 3 libraries that helps students find empty seats.'
    await story.fill(sample)
    await page
      .locator('.studio-form input[maxlength="110"]')
      .fill('Which library should we add next?')
    await page
      .locator('.shot-drop input')
      .setInputFiles({ name: 'sample.jpg', mimeType: 'image/jpeg', buffer: screen })
    await page.waitForSelector('.shot img')
    assert.equal(calls.length, 0)
    const polish = await live('Polish', 'text')
    assert.equal(await suggested.inputValue(), polish.text)
    assert.equal(await story.inputValue(), sample)
    await click('Use answer')
    assert.equal(await story.inputValue(), polish.text)
    await click('Undo replacement')
    assert.equal(await story.inputValue(), sample)
    const review = await live('Review', 'review')
    const feedback = await page.locator('.sv-feedback').innerText()
    for (const key of ['clarity', 'invitation', 'privacy']) {
      assert.ok(Number.isInteger(review[key]) && review[key] >= 0 && review[key] <= 100)
      assert.ok(feedback.includes(review[key] + '%'))
    }
    await click('Dismiss suggestion')
    const description = await live('Draft from screenshot', 'text')
    assert.equal(await suggested.inputValue(), description.text)
    await page.getByLabel('Answer to replace').selectOption('detail')
    const detail = description.text.slice(0, 180)
    await suggested.fill(detail)
    await click('Use answer')
    assert.equal(await page.locator('.studio-form .field textarea').last().inputValue(), detail)
    await click('Seal pack')
    await click('Tear it for me')
    const caption = page.locator('.post-field textarea')
    await caption.fill(sample)
    await page.locator('.sv-toggle').click()
    const translation = await live('Translate', 'text')
    assert.match(translation.text, /\p{Script=Devanagari}/u)
    await click('Use Hindi caption')
    assert.equal(await caption.inputValue(), translation.text)
    const speech = await live('Read aloud', 'audio')
    const audio = page.locator('.sv-caption audio')
    await audio.evaluate(async (el) => {
      await el.play()
    })
    await page.waitForFunction(() => document.querySelector('.sv-caption audio')?.currentTime > 0)
    const duration = await audio.evaluate((el) => el.duration)
    assert.ok(duration > 1 && duration < 30)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.sv-caption a').click(),
    ])
    assert.equal(download.suggestedFilename(), 'postquest-hi-IN.mp3')
    assert.equal((await stat(await download.path())).size, Buffer.from(speech.mp3, 'base64').length)
    t.diagnostic('Hindi MP3 decoded, played and downloaded (' + duration.toFixed(2) + 's)')
    await click('Restore previous caption')
    assert.equal(await caption.inputValue(), sample)
    await page.locator('dialog .upgrade').click()
    await click('Voice note')
    // Test the recorder lifecycle with a synthetic input, then upload actual Bulbul speech.
    await click('Record')
    await page.waitForTimeout(1100)
    await page.locator('.sv-voice button.sv-primary').click()
    await page.waitForSelector('.sv-voice audio')
    await click('Discard voice note')
    await page
      .locator('.sv-voice input')
      .setInputFiles({
        name: 'narration.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.from(speech.mp3, 'base64'),
      })
    const dictated = await live('Clean up · Dictate', 'text')
    assert.equal(await suggested.inputValue(), dictated.text)
    assert.equal(dictated.raw, false)
    assert.match(dictated.text, /\p{Script=Devanagari}/u)
    await click('Dismiss suggestion')
    const english = await live('To English · Saaras', 'text')
    assert.match(english.text, /librar|seat|student/i)
    await click('Use answer')
    assert.equal(await story.inputValue(), english.text)
    assert.deepEqual(calls, Array(7).fill('POST'))
    assert.deepEqual(errors, [])
  },
)
